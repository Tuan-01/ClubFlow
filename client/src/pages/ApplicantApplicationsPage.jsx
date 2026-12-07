import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { apiClient } from '../api/client';

function formatDate(value) {
  if (!value) return 'Not available yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available yet';
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function screeningLabel(status) {
  return (
    { submitted: 'Under review', shortlisted: 'Shortlisted', rejected: 'Not shortlisted' }[
      status
    ] || 'Pending'
  );
}

function screeningClass(status) {
  return status === 'shortlisted'
    ? 'badge-success'
    : status === 'rejected'
      ? 'badge-danger'
      : 'badge-info';
}

function resultLabel(result) {
  if (result === 'pass') return 'Passed';
  if (result === 'fail') return 'Not selected';
  return 'Pending';
}

function StatusPill({ status }) {
  return <span className={`badge ${screeningClass(status)}`}>{screeningLabel(status)}</span>;
}

export function ApplicantApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiClient
      .get('/api/applications/mine', { signal: controller.signal })
      .then((data) => setApplications(Array.isArray(data.applications) ? data.applications : []))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message || 'Unable to load your applications.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    const controller = new AbortController();
    apiClient
      .get('/api/notifications', { signal: controller.signal })
      .then((data) => setNotifications(Array.isArray(data.notifications) ? data.notifications : []))
      .catch((err) => {
        if (err.name !== 'AbortError')
          setNotificationError(err.message || 'Notifications are temporarily unavailable.');
      });
    return () => controller.abort();
  }, [reload]);

  const markNotificationRead = async (notificationId) => {
    try {
      const data = await apiClient.patch(
        `/api/notifications/${encodeURIComponent(notificationId)}/read`,
        {}
      );
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId ? data.notification || { ...item, isRead: true } : item
        )
      );
    } catch (err) {
      setNotificationError(err.message || 'Unable to update this notification.');
    }
  };

  return (
    <Layout title="My Applications" topbarLabel="Applicant · Step C6">
      <div className="page-header">
        <div className="page-header-top">
          <div>
            <h1>My applications</h1>
            <p className="page-subtitle">
              Keep track of your applications, interview schedules, and final results.
            </p>
          </div>
          <Link to="/apply" className="btn btn-primary">
            Apply for another position
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingState title="Loading applications" message="Fetching your application records..." />
      ) : null}
      {!loading && error ? (
        <ErrorState
          title="Couldn't load applications"
          message={error}
          onRetry={() => setReload((n) => n + 1)}
        />
      ) : null}
      {!loading && !error && applications.length === 0 ? (
        <EmptyState
          title="No applications yet"
          message="When you apply for a position, it will appear here so you can follow its progress."
          action={{ to: '/apply', label: 'Browse open positions' }}
        />
      ) : null}
      {!loading && !error && applications.length > 0 ? (
        <>
          <div className="applicant-tracking-summary">
            <div>
              <strong>{applications.length}</strong>
              <span>Total applications</span>
            </div>
            <div>
              <strong>
                {applications.filter((a) => a.screeningStatus === 'shortlisted').length}
              </strong>
              <span>Shortlisted</span>
            </div>
            <div>
              <strong>{applications.filter((a) => a.interview).length}</strong>
              <span>Interviews scheduled</span>
            </div>
          </div>
          {notifications.length > 0 ? (
            <section
              className="card applicant-notifications"
              aria-labelledby="applicant-notifications-title"
            >
              <div className="applicant-notifications-heading">
                <h2 id="applicant-notifications-title">Updates</h2>
                <span className="badge badge-info">
                  {notifications.filter((item) => !item.isRead).length} unread
                </span>
              </div>
              {notifications.map((item) => (
                <div
                  className={`applicant-notification-row ${item.isRead ? 'is-read' : ''}`}
                  key={item.id}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                    <span>{formatDate(item.createdAt)}</span>
                  </div>
                  {!item.isRead ? (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => markNotificationRead(item.id)}
                    >
                      Mark as read
                    </button>
                  ) : (
                    <span className="text-muted">Read</span>
                  )}
                </div>
              ))}
            </section>
          ) : null}
          {notificationError ? (
            <p className="text-muted" role="status">
              {notificationError}
            </p>
          ) : null}
          <section className="applicant-tracking-list" aria-label="Your applications">
            {applications.map((application) => (
              <article className="card applicant-tracking-card" key={application.id}>
                <div className="applicant-tracking-main">
                  <div>
                    <p className="applicant-tracking-department">{application.department}</p>
                    <h2>{application.positionTitle}</h2>
                    <p className="text-muted">
                      Application {application.id} · Submitted {formatDate(application.submittedAt)}
                    </p>
                  </div>
                  <StatusPill status={application.screeningStatus} />
                </div>
                <div className="applicant-tracking-meta">
                  <div>
                    <span>Interview</span>
                    <strong>
                      {application.interview
                        ? `${formatDate(application.interview.date)} · ${application.interview.startTime}–${application.interview.endTime}`
                        : 'Not scheduled yet'}
                    </strong>
                  </div>
                  <div>
                    <span>Final result</span>
                    <strong>{resultLabel(application.finalResult)}</strong>
                  </div>
                </div>
                <div className="applicant-tracking-actions">
                  <Link
                    to={`/applications/${encodeURIComponent(application.id)}`}
                    className="btn btn-outline"
                  >
                    View application details
                  </Link>
                </div>
              </article>
            ))}
          </section>
        </>
      ) : null}
    </Layout>
  );
}

export function ApplicantApplicationDetailPage() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cvError, setCvError] = useState('');
  const [cvLoading, setCvLoading] = useState(false);
  const [cvPreviewUrl, setCvPreviewUrl] = useState('');

  useEffect(() => {
    return () => {
      if (cvPreviewUrl) URL.revokeObjectURL(cvPreviewUrl);
    };
  }, [cvPreviewUrl]);

  const loadApplication = useCallback(
    (signal) => {
      setLoading(true);
      setError(null);
      apiClient
        .get(`/api/applications/${encodeURIComponent(id)}`, { signal })
        .then((data) => setApplication(data.application || null))
        .catch((err) => {
          if (err.name !== 'AbortError')
            setError(err.message || 'Unable to load this application.');
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false);
        });
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadApplication(controller.signal);
    return () => controller.abort();
  }, [loadApplication]);

  const openCv = async () => {
    if (!application?.cvUrl || cvLoading) return;
    setCvLoading(true);
    setCvError('');
    try {
      const file = await apiClient.get(application.cvUrl, { responseType: 'blob' });
      if (cvPreviewUrl) URL.revokeObjectURL(cvPreviewUrl);
      const url = URL.createObjectURL(file);
      setCvPreviewUrl(url);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setCvError(err.message || 'Unable to open the CV.');
    } finally {
      setCvLoading(false);
    }
  };

  return (
    <Layout title={`Application ${id}`} topbarLabel={`Applicant · Application ${id}`}>
      <div className="page-header">
        <div className="page-header-top">
          <div>
            <Link to="/applications" className="applicant-back-link">
              ← Back to My Applications
            </Link>
            <h1>Application details</h1>
            <p className="page-subtitle">
              Review the information and latest progress for this application.
            </p>
          </div>
        </div>
      </div>
      {loading ? (
        <LoadingState title="Loading application" message="Fetching your application details..." />
      ) : null}
      {!loading && error ? (
        <ErrorState
          title="Unable to open application"
          message={error}
          onRetry={() => {
            const controller = new AbortController();
            loadApplication(controller.signal);
          }}
          secondaryAction={{ to: '/applications', label: 'Back to applications' }}
        />
      ) : null}
      {!loading && !error && application ? (
        <>
          <section className="card applicant-detail-heading">
            <div>
              <p className="applicant-tracking-department">{application.department}</p>
              <h2>{application.positionTitle}</h2>
              <p className="text-muted">
                Application {application.id} · Submitted {formatDate(application.submittedAt)}
              </p>
            </div>
            <StatusPill status={application.screeningStatus} />
          </section>
          <section className="applicant-detail-grid">
            <article className="card">
              <h2>Application progress</h2>
              <ol className="applicant-progress-list">
                <li className="is-complete">
                  <span className="applicant-progress-dot" />
                  <div>
                    <strong>Application submitted</strong>
                    <p>{formatDate(application.submittedAt)}</p>
                  </div>
                </li>
                <li
                  className={
                    application.screeningStatus === 'submitted' ? 'is-current' : 'is-complete'
                  }
                >
                  <span className="applicant-progress-dot" />
                  <div>
                    <strong>CV screening</strong>
                    <p>{screeningLabel(application.screeningStatus)}</p>
                  </div>
                </li>
                <li className={application.interview ? 'is-complete' : ''}>
                  <span className="applicant-progress-dot" />
                  <div>
                    <strong>Interview</strong>
                    <p>
                      {application.interview
                        ? `${formatDate(application.interview.date)}, ${application.interview.startTime}–${application.interview.endTime}`
                        : 'Schedule will appear here after confirmation'}
                    </p>
                    {application.interview ? (
                      <p>
                        {application.interview.roomName || 'Room to be announced'} · Interviewer:{' '}
                        {application.interview.interviewerName || 'To be announced'}
                      </p>
                    ) : null}
                  </div>
                </li>
                <li
                  className={
                    application.finalResult === 'pass' || application.finalResult === 'fail'
                      ? 'is-complete'
                      : ''
                  }
                >
                  <span className="applicant-progress-dot" />
                  <div>
                    <strong>Final result</strong>
                    <p>
                      {resultLabel(application.finalResult)}
                      {application.resultPublishedAt
                        ? ` · Published ${formatDate(application.resultPublishedAt)}`
                        : ''}
                    </p>
                  </div>
                </li>
              </ol>
            </article>
            <article className="card">
              <h2>Applicant information</h2>
              <dl className="applicant-detail-list">
                <div>
                  <dt>Full name</dt>
                  <dd>{application.fullName}</dd>
                </div>
                <div>
                  <dt>Student ID</dt>
                  <dd>{application.studentId}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{application.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{application.phone}</dd>
                </div>
                <div>
                  <dt>Major</dt>
                  <dd>{application.major}</dd>
                </div>
                <div>
                  <dt>Year of study</dt>
                  <dd>{application.yearOfStudy}</dd>
                </div>
              </dl>
            </article>
            <article className="card">
              <h2>Motivation statement</h2>
              <p className="applicant-motivation-text">{application.motivationStatement}</p>
              <p className="text-muted">
                {application.wordCount ??
                  application.motivationStatement?.trim().split(/\s+/).filter(Boolean).length}{' '}
                words
              </p>
            </article>
            <article className="card">
              <h2>Submitted CV</h2>
              <div className="applicant-cv-row">
                <div>
                  <strong>{application.cvFileName || 'CV attachment'}</strong>
                  <p className="text-muted">
                    {application.cvFileSizeBytes
                      ? `${(application.cvFileSizeBytes / (1024 * 1024)).toFixed(2)} MB`
                      : 'PDF document'}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={openCv}
                  disabled={!application.cvUrl || cvLoading}
                >
                  {cvLoading ? 'Opening...' : 'View CV'}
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
                      PDF Preview: {application.cvFileName || 'CV.pdf'}
                    </span>
                    <div className="header-actions">
                      <a
                        href={cvPreviewUrl}
                        download={application.cvFileName || `${application.id}_CV.pdf`}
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
                    title={`CV preview for ${application.fullName}`}
                    src={cvPreviewUrl}
                    className="cv-preview-frame"
                  />
                </div>
              ) : null}
            </article>
            <article className="card applicant-detail-wide">
              <h2>Interview availability submitted</h2>
              {application.availabilitySlots?.length ? (
                <div className="applicant-slot-list">
                  {application.availabilitySlots.map((slot) => (
                    <span key={slot}>{slot}</span>
                  ))}
                </div>
              ) : (
                <p className="text-muted">No availability information found.</p>
              )}
            </article>
          </section>
        </>
      ) : null}
    </Layout>
  );
}
