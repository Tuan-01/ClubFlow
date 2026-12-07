import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const MAX_CV_BYTES = 5 * 1024 * 1024;
const INITIAL_FORM = {
  positionId: '',
  fullName: '',
  studentId: '',
  email: '',
  phone: '',
  major: '',
  yearOfStudy: '',
  motivationStatement: '',
};

function countWords(value) {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function validateForm(form, cv, slots) {
  const errors = {};
  if (!form.positionId) errors.positionId = 'Choose the position you want to apply for.';
  if (!form.fullName.trim() || form.fullName.trim().length > 100)
    errors.fullName = 'Enter your name (1–100 characters).';
  if (!/^[a-zA-Z0-9]{6,15}$/.test(form.studentId.trim()))
    errors.studentId = 'Use 6–15 letters or numbers.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
    errors.email = 'Enter a valid email address.';
  if (form.phone.trim().length < 8 || form.phone.trim().length > 15)
    errors.phone = 'Enter a phone number with 8–15 characters.';
  if (!form.major.trim() || form.major.trim().length > 100)
    errors.major = 'Enter your major (1–100 characters).';
  if (!/^[1-6]$/.test(String(form.yearOfStudy))) errors.yearOfStudy = 'Choose a year from 1 to 6.';
  if (!form.motivationStatement.trim())
    errors.motivationStatement = 'Write a short motivation statement.';
  else if (countWords(form.motivationStatement) > 300)
    errors.motivationStatement = 'Your statement must not exceed 300 words.';
  if (!cv) errors.cv = 'Upload your CV as a PDF file.';
  else if (cv.type !== 'application/pdf' && !cv.name.toLowerCase().endsWith('.pdf'))
    errors.cv = 'Only PDF files are accepted.';
  else if (cv.size > MAX_CV_BYTES) errors.cv = 'Your PDF must be 5 MB or smaller.';
  if (slots.length === 0) errors.availabilitySlots = 'Choose at least one interview time slot.';
  return errors;
}

export function ApplyPage() {
  const { user, token } = useAuth();
  const [campaign, setCampaign] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    fullName: user?.name || '',
    studentId: user?.studentId || '',
    email: user?.email || '',
  }));
  const [cv, setCv] = useState(null);
  const [slots, setSlots] = useState([]);
  const [errors, setErrors] = useState({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [campaignClosedError, setCampaignClosedError] = useState(false);
  const [successApplication, setSuccessApplication] = useState(null);
  const [duplicateApplication, setDuplicateApplication] = useState(null);
  const requestRef = useRef(null);

  const wordCount = useMemo(() => countWords(form.motivationStatement), [form.motivationStatement]);

  const loadCampaign = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await apiClient.get('/campaign/public', { signal: controller.signal });
      if (!controller.signal.aborted) setCampaign(response?.campaign || null);
      if (!response?.campaign && !controller.signal.aborted)
        setLoadError(new Error('Campaign information was not returned by the server.'));
    } catch (error) {
      if (error?.name !== 'AbortError' && !controller.signal.aborted) setLoadError(error);
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaign();
    return () => requestRef.current?.abort();
  }, [loadCampaign]);

  const updateField = (event) => {
    const { name, value } = event.target;
    const updatedForm = { ...form, [name]: value };
    setForm(updatedForm);
    if (hasAttemptedSubmit) {
      const fieldError = validateForm(updatedForm, cv, slots)[name];
      setErrors((current) => ({ ...current, [name]: fieldError }));
    }
  };

  const updateSlots = (slot, checked) => {
    const nextSlots = checked ? [...slots, slot] : slots.filter((item) => item !== slot);
    setSlots(nextSlots);
    if (hasAttemptedSubmit) {
      const fieldError = validateForm(form, cv, nextSlots).availabilitySlots;
      setErrors((current) => ({ ...current, availabilitySlots: fieldError }));
    }
  };

  const handleCvChange = (event) => {
    const selected = event.target.files?.[0] || null;
    setCv(selected);
    if (hasAttemptedSubmit) {
      const fieldError = validateForm(form, selected, slots).cv;
      setErrors((current) => ({ ...current, cv: fieldError }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || campaignClosedError || !campaign?.applicationsOpen) return;
    setHasAttemptedSubmit(true);
    setSubmitError('');
    setDuplicateApplication(null);
    const nextErrors = validateForm(form, cv, slots);
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const signature = new Uint8Array(await cv.slice(0, 5).arrayBuffer());
    const pdfHeader = String.fromCharCode(...signature);
    if (pdfHeader !== '%PDF-') {
      setErrors({ cv: 'This file does not appear to be a valid PDF. Please choose another file.' });
      return;
    }

    const payload = new FormData();
    payload.append('positionId', form.positionId);
    payload.append('fullName', form.fullName.trim());
    payload.append('studentId', form.studentId.trim());
    payload.append('email', form.email.trim());
    payload.append('phone', form.phone.trim());
    payload.append('major', form.major.trim());
    payload.append('yearOfStudy', String(Number(form.yearOfStudy)));
    payload.append('motivationStatement', form.motivationStatement.trim());
    slots.forEach((slot) => payload.append('availabilitySlots', slot));
    payload.append('cv', cv);

    setIsSubmitting(true);
    try {
      const response = await apiClient.post('/applications', payload, { token });
      setSuccessApplication(response?.application || null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        const fieldErrors = error.fields || {};
        const mapped = {};
        Object.entries(fieldErrors).forEach(([field, message]) => {
          if (field in INITIAL_FORM || field === 'cv' || field === 'availabilitySlots')
            mapped[field] = message;
        });
        if (Object.keys(mapped).length) setErrors(mapped);
        else setSubmitError(error.message);
      } else if (
        error instanceof ApiError &&
        error.status === 409 &&
        error.code === 'DUPLICATE_APPLICATION'
      ) {
        try {
          const mine = await apiClient.get('/applications/mine', { token });
          const existing = (mine?.applications || []).find(
            (application) => application.positionId === form.positionId
          );
          setDuplicateApplication(
            existing || { positionTitle: selectedPosition?.title || 'this position' }
          );
        } catch {
          setSubmitError(
            'You have already applied for this position. Open My Applications to view your existing submission.'
          );
        }
      } else if (
        error instanceof ApiError &&
        error.status === 409 &&
        error.code === 'CAMPAIGN_CLOSED'
      ) {
        setCampaignClosedError(true);
        setSubmitError(
          'This recruitment campaign has closed and is no longer accepting applications.'
        );
      } else {
        setSubmitError(
          error.message || 'Your application could not be submitted. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedPosition = campaign?.positions?.find((position) => position.id === form.positionId);
  const slotsAvailable = Array.isArray(campaign?.availableTimeSlots)
    ? campaign.availableTimeSlots
    : [];

  if (isLoading) {
    return (
      <Layout title="Submit Application" topbarLabel="Applicant · Step C5">
        <div className="page-header">
          <h1>Submit your application</h1>
        </div>
        <LoadingState
          title="Loading application form"
          message="Fetching current positions and interview availability..."
        />
      </Layout>
    );
  }
  if (loadError) {
    return (
      <Layout title="Submit Application" topbarLabel="Applicant · Step C5">
        <div className="page-header">
          <h1>Submit your application</h1>
        </div>
        <ErrorState
          title="Unable to load the application form"
          message={loadError.message}
          onRetry={loadCampaign}
        />
      </Layout>
    );
  }
  if (!campaign) {
    return (
      <Layout title="Submit Application" topbarLabel="Applicant · Step C5">
        <div className="page-header">
          <h1>Submit your application</h1>
        </div>
        <EmptyState
          title="No campaign is available"
          message="There is no published recruitment campaign to apply for right now."
          action={{ to: '/', label: 'Return to campaign page' }}
        />
      </Layout>
    );
  }
  if (successApplication) {
    return (
      <Layout title="Application Submitted" topbarLabel="Applicant · Step C5">
        <div className="page-header">
          <h1>Application submitted</h1>
          <p className="page-subtitle">
            Your application has been sent to the Student Activities Board.
          </p>
        </div>
        <section className="card apply-success" role="status">
          <span className="apply-success-icon" aria-hidden="true">
            ✓
          </span>
          <h2>Thank you for applying!</h2>
          <p>
            {successApplication.positionTitle ||
              selectedPosition?.title ||
              'Your selected position'}
            {successApplication.id ? ` · Application ${successApplication.id}` : ''}
          </p>
          <p className="text-muted">
            You can track your application status from your applicant workspace.
          </p>
          <div className="header-actions">
            <Link to="/applications" className="btn btn-primary">
              View My Applications
            </Link>
            <Link to="/" className="btn btn-outline">
              Back to Campaign
            </Link>
          </div>
        </section>
      </Layout>
    );
  }

  return (
    <Layout title="Submit Application" topbarLabel="Applicant · Step C5">
      <div className="page-header">
        <div className="page-header-top">
          <div>
            <p className="apply-eyebrow">{campaign.clubName}</p>
            <h1>Submit your application</h1>
            <p className="page-subtitle">
              Complete the form below to apply for a position in {campaign.name}.
            </p>
          </div>
          <span
            className={`badge ${campaign.applicationsOpen && !campaignClosedError ? 'badge-success' : 'badge-warning'}`}
          >
            {campaign.applicationsOpen && !campaignClosedError
              ? 'Applications Open'
              : 'Applications Closed'}
          </span>
        </div>
      </div>

      {!campaign.applicationsOpen && !campaignClosedError ? (
        <EmptyState
          title="Applications are closed"
          message="This recruitment campaign is no longer accepting applications."
          action={{ to: '/', label: 'Return to campaign page' }}
        />
      ) : campaign.positions?.length === 0 ? (
        <EmptyState
          title="No positions are available"
          message="There are currently no positions listed for this campaign."
          action={{ to: '/', label: 'Return to campaign page' }}
        />
      ) : (
        <form className="apply-form" onSubmit={handleSubmit} noValidate>
          <section className="card apply-section" aria-labelledby="apply-position-heading">
            <div className="apply-section-heading">
              <span className="apply-step-number">01</span>
              <div>
                <h2 id="apply-position-heading">Choose a position</h2>
                <p className="text-muted">
                  Select one role for this application. You can submit separate applications for
                  other roles.
                </p>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="positionId">
                Position <span className="required-mark">*</span>
              </label>
              <select
                id="positionId"
                name="positionId"
                value={form.positionId}
                onChange={updateField}
                aria-invalid={Boolean(errors.positionId)}
                aria-describedby={errors.positionId ? 'positionId-error' : undefined}
              >
                <option value="">Select a position</option>
                {campaign.positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {position.title} — {position.department}
                  </option>
                ))}
              </select>
              {errors.positionId && (
                <p className="field-error" id="positionId-error">
                  {errors.positionId}
                </p>
              )}
            </div>
            {selectedPosition && (
              <div className="apply-position-summary">
                <strong>{selectedPosition.title}</strong>
                <span>
                  {selectedPosition.department} · {selectedPosition.quota}{' '}
                  {selectedPosition.quota === 1 ? 'opening' : 'openings'}
                </span>
                <p>{selectedPosition.description}</p>
                <p className="text-muted">
                  <strong>Requirements:</strong> {selectedPosition.requirements}
                </p>
              </div>
            )}
          </section>

          <section className="card apply-section" aria-labelledby="apply-student-heading">
            <div className="apply-section-heading">
              <span className="apply-step-number">02</span>
              <div>
                <h2 id="apply-student-heading">Student information</h2>
                <p className="text-muted">Provide your current contact and academic details.</p>
              </div>
            </div>
            <div className="form-grid-2">
              {[
                ['fullName', 'Full name', 'text', 'e.g. Nguyễn Minh Anh'],
                ['studentId', 'Student ID', 'text', 'e.g. S20241001'],
                ['email', 'Email address', 'email', 'name@example.com'],
                ['phone', 'Phone number', 'tel', 'e.g. 0912345678'],
                ['major', 'Major', 'text', 'e.g. Business IT'],
              ].map(([name, label, type, placeholder]) => (
                <div className="form-group" key={name}>
                  <label htmlFor={name}>
                    {label} <span className="required-mark">*</span>
                  </label>
                  <input
                    id={name}
                    name={name}
                    type={type}
                    value={form[name]}
                    onChange={updateField}
                    placeholder={placeholder}
                    maxLength={
                      name === 'fullName' || name === 'major'
                        ? 100
                        : name === 'studentId'
                          ? 15
                          : name === 'phone'
                            ? 15
                            : undefined
                    }
                    autoComplete={
                      name === 'fullName'
                        ? 'name'
                        : name === 'email'
                          ? 'email'
                          : name === 'phone'
                            ? 'tel'
                            : 'off'
                    }
                    aria-invalid={Boolean(errors[name])}
                    aria-describedby={errors[name] ? `${name}-error` : undefined}
                  />
                  {errors[name] && (
                    <p className="field-error" id={`${name}-error`}>
                      {errors[name]}
                    </p>
                  )}
                </div>
              ))}
              <div className="form-group">
                <label htmlFor="yearOfStudy">
                  Year of study <span className="required-mark">*</span>
                </label>
                <select
                  id="yearOfStudy"
                  name="yearOfStudy"
                  value={form.yearOfStudy}
                  onChange={updateField}
                  aria-invalid={Boolean(errors.yearOfStudy)}
                  aria-describedby={errors.yearOfStudy ? 'yearOfStudy-error' : undefined}
                >
                  <option value="">Select your year</option>
                  {[1, 2, 3, 4, 5, 6].map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
                {errors.yearOfStudy && (
                  <p className="field-error" id="yearOfStudy-error">
                    {errors.yearOfStudy}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="card apply-section" aria-labelledby="apply-cv-heading">
            <div className="apply-section-heading">
              <span className="apply-step-number">03</span>
              <div>
                <h2 id="apply-cv-heading">CV and motivation</h2>
                <p className="text-muted">
                  Tell us about your experience and why you want to join.
                </p>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="cv">
                Upload your CV <span className="required-mark">*</span>
              </label>
              <input
                id="cv"
                name="cv"
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleCvChange}
                aria-invalid={Boolean(errors.cv)}
                aria-describedby={errors.cv ? 'cv-error' : 'cv-hint'}
              />
              <p className="form-hint" id="cv-hint">
                PDF only · Maximum file size: 5 MB
                {cv ? ` · Selected: ${cv.name} (${(cv.size / (1024 * 1024)).toFixed(2)} MB)` : ''}
              </p>
              {errors.cv && (
                <p className="field-error" id="cv-error">
                  {errors.cv}
                </p>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="motivationStatement">
                Motivation statement <span className="required-mark">*</span>
              </label>
              <textarea
                id="motivationStatement"
                name="motivationStatement"
                rows="7"
                value={form.motivationStatement}
                onChange={updateField}
                placeholder="Explain why you are interested in this position and what you can contribute..."
                aria-invalid={Boolean(errors.motivationStatement)}
                aria-describedby={
                  errors.motivationStatement
                    ? 'motivationStatement-error motivation-word-count'
                    : 'motivation-word-count'
                }
              />
              <div className="apply-word-count" id="motivation-word-count">
                <span>Maximum 300 words</span>
                <strong className={wordCount > 300 ? 'apply-word-over' : ''}>
                  {wordCount}/300 words
                </strong>
              </div>
              {errors.motivationStatement && (
                <p className="field-error" id="motivationStatement-error">
                  {errors.motivationStatement}
                </p>
              )}
            </div>
          </section>

          <section className="card apply-section" aria-labelledby="apply-availability-heading">
            <div className="apply-section-heading">
              <span className="apply-step-number">04</span>
              <div>
                <h2 id="apply-availability-heading">Interview availability</h2>
                <p className="text-muted">
                  Select every time slot when you are available. The interview date is{' '}
                  {campaign.interviewDate || 'to be announced'}.
                </p>
              </div>
            </div>
            {slotsAvailable.length ? (
              <fieldset
                className="apply-slot-fieldset"
                aria-describedby={errors.availabilitySlots ? 'availabilitySlots-error' : undefined}
              >
                <legend>
                  Available time slots <span className="required-mark">*</span>
                </legend>
                <p className="form-hint">Choose at least one slot. You may select more than one.</p>
                <div className="apply-slot-grid">
                  {slotsAvailable.map((slot) => (
                    <label
                      className={`apply-slot-option${slots.includes(slot) ? ' selected' : ''}`}
                      key={slot}
                    >
                      <input
                        type="checkbox"
                        checked={slots.includes(slot)}
                        onChange={(event) => updateSlots(slot, event.target.checked)}
                      />
                      <span>{slot}</span>
                    </label>
                  ))}
                </div>
                {errors.availabilitySlots && (
                  <p className="field-error" id="availabilitySlots-error">
                    {errors.availabilitySlots}
                  </p>
                )}
              </fieldset>
            ) : (
              <p className="apply-no-slots">
                No interview time slots are currently available. Please check back later.
              </p>
            )}
          </section>

          {submitError && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">
                <p className="alert-title">Unable to submit application</p>
                <p>{submitError}</p>
              </div>
            </div>
          )}
          {duplicateApplication && (
            <div className="alert alert-warning" role="alert">
              <div className="alert-content">
                <p className="alert-title">You have already applied for this position</p>
                <p>
                  {duplicateApplication.id
                    ? `Your existing application is ${duplicateApplication.id}.`
                    : 'Your existing application is available in My Applications.'}
                </p>
              </div>
              <Link
                to={
                  duplicateApplication.id
                    ? `/applications/${duplicateApplication.id}`
                    : '/applications'
                }
                className="btn btn-outline"
              >
                View existing application
              </Link>
            </div>
          )}
          <div className="apply-submit-row">
            <p className="text-muted">
              Fields marked with <span className="required-mark">*</span> are required.
            </p>
            <button
              type="submit"
              className="btn btn-primary apply-submit-button"
              disabled={isSubmitting || campaignClosedError || slotsAvailable.length === 0}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      )}
    </Layout>
  );
}
