import { useCallback, useEffect, useState } from 'react';
import { Layout } from '../components/Layout';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { apiClient } from '../api/client';

function formatInterviewDate(value) {
  if (!value) return 'Date to be announced';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(date);
}

function recommendationLabel(value) {
  return (
    {
      recommend: 'Recommend',
      conditional: 'Recommend with reservations',
      not_recommend: 'Do not recommend',
    }[value] || value
  );
}

function AssessmentSummary({ assessment }) {
  return (
    <section className="interviewer-assessment-summary" aria-label="Submitted assessment">
      <div className="interviewer-assessment-summary-heading">
        <h3>Assessment submitted</h3>
        <span className="badge badge-success">Completed</span>
      </div>
      <dl className="interviewer-assessment-details">
        <div>
          <dt>Recommendation</dt>
          <dd>{recommendationLabel(assessment.recommendation)}</dd>
        </div>
        <div>
          <dt>Score</dt>
          <dd>{assessment.score} / 10</dd>
        </div>
        <div className="interviewer-feedback">
          <dt>Feedback</dt>
          <dd>{assessment.feedback}</dd>
        </div>
      </dl>
    </section>
  );
}

function InterviewCard({ interview, onAssessmentSubmitted }) {
  const [recommendation, setRecommendation] = useState('recommend');
  const [score, setScore] = useState('8');
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [openingCv, setOpeningCv] = useState(false);
  const [cvError, setCvError] = useState('');
  const [cvPreviewUrl, setCvPreviewUrl] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [assessment, setAssessment] = useState(interview.assessment || null);

  useEffect(() => {
    return () => {
      if (cvPreviewUrl) URL.revokeObjectURL(cvPreviewUrl);
    };
  }, [cvPreviewUrl]);

  const openCv = async () => {
    const cvPath =
      interview.cvUrl || `/api/applications/${encodeURIComponent(interview.applicationId)}/cv`;
    if (openingCv) return;
    setOpeningCv(true);
    setCvError('');
    try {
      const file = await apiClient.get(cvPath, { responseType: 'blob' });
      if (cvPreviewUrl) URL.revokeObjectURL(cvPreviewUrl);
      const url = URL.createObjectURL(file);
      setCvPreviewUrl(url);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setCvError(err.message || 'Unable to open this CV.');
    } finally {
      setOpeningCv(false);
    }
  };

  const submitAssessment = async (event) => {
    event.preventDefault();
    if (submitting || assessment) return;
    setSubmitting(true);
    setSubmitError('');
    setFieldErrors({});
    try {
      const data = await apiClient.post(
        `/api/interviews/${encodeURIComponent(interview.id)}/assessment`,
        {
          recommendation,
          score: Number(score),
          feedback: feedback.trim(),
        }
      );
      const saved = data.assessment || null;
      setAssessment(saved);
      if (saved) onAssessmentSubmitted(interview.id, saved);
    } catch (err) {
      setSubmitError(err.message || 'Unable to submit the assessment.');
      setFieldErrors(err.fields || {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="card interviewer-interview-card">
      <div className="interviewer-interview-heading">
        <div>
          <p className="interviewer-department">{interview.department || 'Department'}</p>
          <h2>{interview.applicantName}</h2>
          <p className="text-muted">
            {interview.studentId || 'Student ID unavailable'} · Application{' '}
            {interview.applicationId}
          </p>
        </div>
        <span className={`badge ${assessment ? 'badge-success' : 'badge-draft'}`}>
          {assessment ? 'Assessed' : 'Assessment pending'}
        </span>
      </div>

      <div className="interviewer-interview-meta">
        <div>
          <span>Position</span>
          <strong>{interview.positionTitle}</strong>
        </div>
        <div>
          <span>Date</span>
          <strong>{formatInterviewDate(interview.date)}</strong>
        </div>
        <div>
          <span>Time</span>
          <strong>
            {interview.startTime} – {interview.endTime}
          </strong>
        </div>
        <div>
          <span>Location</span>
          <strong>{interview.roomName || 'Room to be announced'}</strong>
        </div>
      </div>

      <div className="interviewer-cv-action">
        <div>
          <strong>Candidate CV</strong>
          <p className="text-muted">Only assigned interviewers can access this document.</p>
        </div>
        <button type="button" className="btn btn-outline" onClick={openCv} disabled={openingCv}>
          {openingCv ? 'Opening CV...' : 'View CV'}
        </button>
      </div>
      {cvError ? (
        <p className="field-error" role="alert">
          {cvError}
        </p>
      ) : null}
      {cvPreviewUrl ? (
        <div className="cv-preview-box">
          <div className="cv-preview-bar">
            <span className="text-muted">
              PDF Preview: {interview.applicantName} ({interview.applicationId})
            </span>
            <div className="header-actions">
              <a
                href={cvPreviewUrl}
                download={`${interview.applicationId}_CV.pdf`}
                className="btn btn-outline"
              >
                Download PDF
              </a>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  URL.revokeObjectURL(cvPreviewUrl);
                  setCvPreviewUrl('');
                }}
              >
                Hide Preview
              </button>
            </div>
          </div>
          <iframe
            title={`CV preview for ${interview.applicantName}`}
            src={cvPreviewUrl}
            className="cv-preview-frame"
          />
        </div>
      ) : null}

      {assessment ? (
        <AssessmentSummary assessment={assessment} />
      ) : (
        <form className="interviewer-assessment-form" onSubmit={submitAssessment}>
          <div className="interviewer-form-heading">
            <div>
              <h3>Interview assessment</h3>
              <p className="text-muted">Submit one assessment for this interview.</p>
            </div>
            <span className="badge badge-info">Required</span>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label htmlFor={`recommendation-${interview.id}`}>
                Recommendation <span className="required-mark">*</span>
              </label>
              <select
                id={`recommendation-${interview.id}`}
                value={recommendation}
                onChange={(event) => setRecommendation(event.target.value)}
              >
                <option value="recommend">Recommend</option>
                <option value="conditional">Recommend with reservations</option>
                <option value="not_recommend">Do not recommend</option>
              </select>
              {fieldErrors.recommendation ? (
                <p className="field-error">{fieldErrors.recommendation}</p>
              ) : null}
            </div>
            <div className="form-group">
              <label htmlFor={`score-${interview.id}`}>
                Interview score (1–10) <span className="required-mark">*</span>
              </label>
              <select
                id={`score-${interview.id}`}
                value={score}
                onChange={(event) => setScore(event.target.value)}
              >
                {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>
                    {value} / 10
                  </option>
                ))}
              </select>
              {fieldErrors.score ? <p className="field-error">{fieldErrors.score}</p> : null}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor={`feedback-${interview.id}`}>
              Interview feedback <span className="required-mark">*</span>
            </label>
            <textarea
              id={`feedback-${interview.id}`}
              rows="4"
              maxLength="1000"
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="Write your observations and feedback (1–1000 characters)."
              aria-invalid={Boolean(fieldErrors.feedback)}
            />
            <p className="form-hint">{feedback.length} / 1000 characters</p>
            {fieldErrors.feedback ? <p className="field-error">{fieldErrors.feedback}</p> : null}
          </div>

          {submitError ? (
            <div className="alert alert-danger" role="alert">
              {submitError}
            </div>
          ) : null}
          <div className="interviewer-submit-row">
            <p className="form-hint">You cannot edit an assessment after submitting it.</p>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !feedback.trim()}
            >
              {submitting ? 'Submitting...' : 'Submit assessment'}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export function InterviewerInterviewsPage() {
  const [interviews, setInterviews] = useState([]);
  const [scheduleConfirmed, setScheduleConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const loadInterviews = useCallback((signal) => {
    setLoading(true);
    setError('');
    apiClient
      .get('/api/interviews/mine', { signal })
      .then((data) => {
        setScheduleConfirmed(Boolean(data.scheduleConfirmed));
        setInterviews(Array.isArray(data.interviews) ? data.interviews : []);
      })
      .catch((err) => {
        if (err.name !== 'AbortError')
          setError(err.message || 'Unable to load your assigned interviews.');
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadInterviews(controller.signal);
    return () => controller.abort();
  }, [loadInterviews, reload]);

  const updateAssessment = (interviewId, assessment) => {
    setInterviews((current) =>
      current.map((item) => (item.id === interviewId ? { ...item, assessment } : item))
    );
  };

  const assessedCount = interviews.filter((item) => item.assessment).length;

  return (
    <Layout title="My Interviews" topbarLabel="Interviewer · Step C10">
      <div className="page-header">
        <div className="page-header-top">
          <div>
            <h1>My assigned interviews</h1>
            <p className="page-subtitle">
              Review your interview schedule, access assigned candidates’ CVs, and submit
              assessments.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setReload((value) => value + 1)}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState
          title="Loading assigned interviews"
          message="Fetching interviews assigned to your account..."
        />
      ) : null}
      {!loading && error ? (
        <ErrorState
          title="Couldn't load interviews"
          message={error}
          onRetry={() => setReload((value) => value + 1)}
        />
      ) : null}
      {!loading && !error && !scheduleConfirmed ? (
        <EmptyState
          title="Interview schedule not confirmed yet"
          message="Your assigned interviews will appear here after the Executive confirms the interview schedule."
        />
      ) : null}
      {!loading && !error && scheduleConfirmed && interviews.length === 0 ? (
        <EmptyState
          title="No interviews assigned"
          message="There are currently no confirmed interviews assigned to your account. Please check again later."
        />
      ) : null}
      {!loading && !error && scheduleConfirmed && interviews.length > 0 ? (
        <>
          <section className="interviewer-summary" aria-label="Interview summary">
            <div>
              <strong>{interviews.length}</strong>
              <span>Assigned interviews</span>
            </div>
            <div>
              <strong>{assessedCount}</strong>
              <span>Assessments submitted</span>
            </div>
            <div>
              <strong>{interviews.length - assessedCount}</strong>
              <span>Pending assessments</span>
            </div>
          </section>
          <div className="interviewer-interview-list">
            {interviews.map((interview) => (
              <InterviewCard
                key={interview.id}
                interview={interview}
                onAssessmentSubmitted={updateAssessment}
              />
            ))}
          </div>
        </>
      ) : null}
    </Layout>
  );
}
