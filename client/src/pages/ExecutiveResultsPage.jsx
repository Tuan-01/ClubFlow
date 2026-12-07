import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layout } from '../components/Layout';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { apiClient } from '../api/client';

function formatDate(value) {
  if (!value) return 'Not published yet';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function recommendationLabel(value) {
  return (
    {
      recommend: 'Recommend',
      conditional: 'Recommend with reservations',
      not_recommend: 'Do not recommend',
    }[value] || 'No assessment submitted'
  );
}

function ResultBadge({ result }) {
  const label = result === 'pass' ? 'Pass' : result === 'fail' ? 'Fail' : 'Pending';
  const className =
    result === 'pass' ? 'badge-success' : result === 'fail' ? 'badge-danger' : 'badge-warning';
  return <span className={`badge ${className}`}>{label}</span>;
}

export function ExecutiveResultsPage() {
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [savingId, setSavingId] = useState('');
  const [rowErrors, setRowErrors] = useState({});
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishMessage, setPublishMessage] = useState('');
  const [showPublishConfirmation, setShowPublishConfirmation] = useState(false);

  const loadResults = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const result = await apiClient.get('/api/results', { signal });
      setData(result);
      setDrafts((current) => {
        const next = { ...current };
        for (const item of result.items || []) {
          if (!next[item.applicationId]) {
            next[item.applicationId] = {
              finalResult:
                item.finalResult === 'pass' || item.finalResult === 'fail' ? item.finalResult : '',
              decisionNote: item.decisionNote || '',
            };
          }
        }
        return next;
      });
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message || 'Unable to load final results.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadResults(controller.signal);
    return () => controller.abort();
  }, [loadResults, reload]);

  const items = useMemo(() => data?.items || [], [data?.items]);
  const summary = data?.summary || {
    totalEligible: 0,
    passCount: 0,
    failCount: 0,
    pendingCount: 0,
  };
  const allDecided = summary.pendingCount === 0 && summary.totalEligible > 0;
  const hasUnsavedDrafts = useMemo(
    () =>
      items.some((item) => {
        const draft = drafts[item.applicationId];
        if (!draft) return false;
        const savedResult = item.finalResult === 'pending' ? '' : item.finalResult;
        return (
          draft.finalResult !== savedResult ||
          (draft.decisionNote || '') !== (item.decisionNote || '')
        );
      }),
    [items, drafts]
  );

  const updateDraft = (applicationId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [applicationId]: {
        ...(current[applicationId] || { finalResult: '', decisionNote: '' }),
        [field]: value,
      },
    }));
    setRowErrors((current) => ({ ...current, [applicationId]: '' }));
  };

  const saveDecision = async (item) => {
    const draft = drafts[item.applicationId] || {};
    if (!['pass', 'fail'].includes(draft.finalResult)) {
      setRowErrors((current) => ({
        ...current,
        [item.applicationId]: 'Choose Pass or Fail before saving.',
      }));
      return;
    }
    if ((draft.decisionNote || '').length > 500) {
      setRowErrors((current) => ({
        ...current,
        [item.applicationId]: 'Decision note must be 500 characters or fewer.',
      }));
      return;
    }
    setSavingId(item.applicationId);
    setRowErrors((current) => ({ ...current, [item.applicationId]: '' }));
    try {
      const response = await apiClient.patch(
        `/api/results/${encodeURIComponent(item.applicationId)}`,
        {
          finalResult: draft.finalResult,
          decisionNote: draft.decisionNote || '',
        }
      );
      setData((current) => ({
        ...current,
        items: current.items.map((entry) =>
          entry.applicationId === item.applicationId ? response.item : entry
        ),
        summary: response.summary,
      }));
      setDrafts((current) => ({
        ...current,
        [item.applicationId]: {
          finalResult: response.item.finalResult,
          decisionNote: response.item.decisionNote || '',
        },
      }));
    } catch (err) {
      setRowErrors((current) => ({
        ...current,
        [item.applicationId]: err.message || 'Unable to save this decision.',
      }));
    } finally {
      setSavingId('');
    }
  };

  const publishResults = async () => {
    if (!allDecided || data?.resultsPublished || publishing || hasUnsavedDrafts) return;
    setPublishing(true);
    setPublishError('');
    setPublishMessage('');
    try {
      const response = await apiClient.post('/api/results/publish', {});
      setData((current) => ({
        ...current,
        resultsPublished: true,
        publishedAt: response.publishedAt,
      }));
      setPublishMessage(
        `Results published successfully. ${response.notifiedCount} application notification(s) sent.`
      );
      setShowPublishConfirmation(false);
    } catch (err) {
      setPublishError(err.message || 'Unable to publish results.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Layout title="Final Results" topbarLabel="Executive · Step C11">
      <div className="page-header">
        <div className="page-header-top">
          <div>
            <h1>Final recruitment results</h1>
            <p className="page-subtitle">
              Review interviewer assessments, record a Pass or Fail decision for each eligible
              application, then publish the results.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setReload((value) => value + 1)}
            disabled={loading || publishing}
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState
          title="Loading final results"
          message="Fetching eligible applications and interviewer assessments..."
        />
      ) : null}
      {!loading && error ? (
        <ErrorState
          title="Couldn't load final results"
          message={error}
          onRetry={() => setReload((value) => value + 1)}
        />
      ) : null}
      {!loading && !error && data && !data.scheduleConfirmed ? (
        <section className="card results-gate" role="status">
          <h2>Interview schedule not confirmed yet</h2>
          <p>
            Final decisions become available after the Executive confirms the interview schedule in
            C9.
          </p>
          <p className="text-muted">
            Go to Scheduling, resolve any outstanding assignments, and confirm the schedule before
            returning here.
          </p>
        </section>
      ) : null}
      {!loading && !error && data?.scheduleConfirmed ? (
        <>
          <section className="results-summary" aria-label="Final result summary">
            <div>
              <strong>{summary.totalEligible}</strong>
              <span>Eligible applications</span>
            </div>
            <div>
              <strong>{summary.passCount}</strong>
              <span>Pass</span>
            </div>
            <div>
              <strong>{summary.failCount}</strong>
              <span>Fail</span>
            </div>
            <div>
              <strong>{summary.pendingCount}</strong>
              <span>Pending decisions</span>
            </div>
          </section>

          {data.resultsPublished ? (
            <section className="card results-published-banner" role="status">
              <h2>Results published</h2>
              <p>Applicants have been notified. Final decisions are now read-only.</p>
              <p className="text-muted">Published {formatDate(data.publishedAt)}</p>
            </section>
          ) : null}

          {items.length === 0 ? (
            <EmptyState
              title="No eligible applications"
              message="There are no confirmed interview assignments to receive final results yet."
            />
          ) : (
            <section className="results-list" aria-label="Eligible applications">
              {items.map((item) => {
                const draft = drafts[item.applicationId] || { finalResult: '', decisionNote: '' };
                const isSaved =
                  draft.finalResult === item.finalResult &&
                  (draft.decisionNote || '') === (item.decisionNote || '');
                return (
                  <article className="card result-card" key={item.applicationId}>
                    <div className="result-card-heading">
                      <div>
                        <p className="result-position-label">{item.positionTitle}</p>
                        <h2>{item.applicantName}</h2>
                        <p className="text-muted">
                          {item.studentId} · Application {item.applicationId}
                        </p>
                      </div>
                      <ResultBadge result={item.finalResult} />
                    </div>

                    <div className="result-assessment">
                      <h3>Interviewer assessment</h3>
                      {item.assessment ? (
                        <>
                          <div className="result-assessment-facts">
                            <span>
                              <strong>Interviewer:</strong>{' '}
                              {item.interviewerName || 'Not available'}
                            </span>
                            <span>
                              <strong>Recommendation:</strong>{' '}
                              {recommendationLabel(item.assessment.recommendation)}
                            </span>
                            <span>
                              <strong>Score:</strong> {item.assessment.score}/10
                            </span>
                          </div>
                          <p className="result-feedback">{item.assessment.feedback}</p>
                        </>
                      ) : (
                        <p className="text-muted">
                          No interviewer assessment has been submitted for this application.
                        </p>
                      )}
                    </div>

                    <div className="result-decision-form">
                      <div className="form-field">
                        <label htmlFor={`result-${item.applicationId}`}>Final decision</label>
                        <select
                          id={`result-${item.applicationId}`}
                          value={draft.finalResult}
                          disabled={data.resultsPublished || savingId === item.applicationId}
                          onChange={(event) =>
                            updateDraft(item.applicationId, 'finalResult', event.target.value)
                          }
                        >
                          <option value="">Choose a decision</option>
                          <option value="pass">Pass</option>
                          <option value="fail">Fail</option>
                        </select>
                      </div>
                      <div className="form-field result-note-field">
                        <label htmlFor={`note-${item.applicationId}`}>
                          Decision note{' '}
                          <span className="text-muted">(optional, max 500 characters)</span>
                        </label>
                        <textarea
                          id={`note-${item.applicationId}`}
                          rows="2"
                          maxLength="500"
                          value={draft.decisionNote}
                          disabled={data.resultsPublished || savingId === item.applicationId}
                          onChange={(event) =>
                            updateDraft(item.applicationId, 'decisionNote', event.target.value)
                          }
                          placeholder="Add a short explanation for the applicant..."
                        />
                        <span className="field-hint">{draft.decisionNote.length}/500</span>
                      </div>
                      {!data.resultsPublished ? (
                        <div className="result-save-actions">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => saveDecision(item)}
                            disabled={savingId === item.applicationId || isSaved}
                          >
                            {savingId === item.applicationId ? 'Saving...' : 'Save decision'}
                          </button>
                          {isSaved ? <span className="text-muted">Saved</span> : null}
                        </div>
                      ) : null}
                      {rowErrors[item.applicationId] ? (
                        <p className="field-error" role="alert">
                          {rowErrors[item.applicationId]}
                        </p>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {!data.resultsPublished && items.length > 0 ? (
            <section className="card results-publish-panel">
              <div>
                <h2>Publish final results</h2>
                <p>
                  {summary.pendingCount > 0
                    ? `${summary.pendingCount} application(s) still need a saved Pass or Fail decision.`
                    : 'Every eligible application has a saved final decision.'}
                </p>
                {hasUnsavedDrafts ? (
                  <p className="field-error">
                    You have unsaved changes. Save each decision before publishing.
                  </p>
                ) : null}
                {publishError ? (
                  <p className="field-error" role="alert">
                    {publishError}
                  </p>
                ) : null}
                {publishMessage ? (
                  <p className="field-success" role="status">
                    {publishMessage}
                  </p>
                ) : null}
                {showPublishConfirmation ? (
                  <div
                    className="results-publish-confirmation"
                    role="group"
                    aria-label="Confirm publishing results"
                  >
                    <p>
                      Publish all final results? Applicants will be notified, and decisions will
                      become read-only.
                    </p>
                    <div className="results-publish-confirmation-actions">
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setShowPublishConfirmation(false)}
                        disabled={publishing}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={publishResults}
                        disabled={publishing}
                      >
                        {publishing ? 'Publishing...' : 'Confirm publish'}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
              {!showPublishConfirmation ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowPublishConfirmation(true)}
                  disabled={!allDecided || hasUnsavedDrafts || publishing}
                >
                  Publish results
                </button>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}
    </Layout>
  );
}
