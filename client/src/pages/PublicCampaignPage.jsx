import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

function formatDate(dateValue) {
  if (!dateValue) return 'Date to be announced';
  const [year, month, day] = dateValue.split('-').map(Number);
  if (!year || !month || !day) return dateValue;
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

function groupPositions(positions) {
  return positions.reduce((groups, position) => {
    const department = position.department || 'Other Positions';
    if (!groups[department]) groups[department] = [];
    groups[department].push(position);
    return groups;
  }, {});
}

function CampaignHeader({ isAuthenticated, user, applyPath, applicationsOpen }) {
  return (
    <header className="public-header">
      <div className="public-header-inner">
        <Link to="/" className="public-brand" aria-label="ClubFlow home">
          <span className="public-brand-name">ClubFlow</span>
          <span className="public-brand-caption">CLUB RECRUITMENT</span>
        </Link>

        <nav className="public-nav" aria-label="Public navigation">
          <a href="#campaign">Campaign</a>
          <a href="#positions">Positions</a>
          <a href="#instructions">How to apply</a>
          {!isAuthenticated ? (
            <Link to="/login">Sign In</Link>
          ) : user?.role === 'applicant' ? (
            <Link to="/applications">My Applications</Link>
          ) : user?.role === 'executive' ? (
            <Link to="/executive/campaign">Executive Workspace</Link>
          ) : (
            <Link to="/interviewer/interviews">My Interviews</Link>
          )}
          {applicationsOpen ? (
            <Link to={applyPath} className="btn btn-primary public-nav-apply">
              Apply Now
            </Link>
          ) : (
            <a href="#positions" className="btn btn-outline public-nav-apply">
              View Positions
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <div>
          <strong>ClubFlow</strong>
          <p>Student Activities Board recruitment portal</p>
        </div>
        <a href="#campaign">Back to top ↑</a>
      </div>
    </footer>
  );
}

function CampaignContent({ campaign, applyPath }) {
  const positions = useMemo(
    () => (Array.isArray(campaign.positions) ? campaign.positions : []),
    [campaign.positions]
  );
  const departments = useMemo(() => groupPositions(positions), [positions]);
  const totalQuota = positions.reduce(
    (total, position) => total + (Number(position.quota) || 0),
    0
  );
  const applicationsOpen = campaign.applicationsOpen === true;

  return (
    <>
      <section className="public-hero" id="campaign" aria-labelledby="campaign-title">
        <div className="public-hero-content">
          <span className={`badge ${applicationsOpen ? 'badge-success' : 'badge-warning'}`}>
            <span className="public-status-dot" aria-hidden="true" />
            {applicationsOpen ? 'Applications Open' : 'Applications Closed'}
          </span>
          <p className="public-eyebrow">{campaign.clubName}</p>
          <h1 id="campaign-title">{campaign.name}</h1>
          <p className="public-hero-description">{campaign.description}</p>
          <div className="public-hero-actions">
            <Link
              to={applicationsOpen ? applyPath : '#positions'}
              className="btn btn-primary public-hero-button"
            >
              {applicationsOpen ? 'Apply for a Position' : 'Explore Available Positions'}
              <span aria-hidden="true">→</span>
            </Link>
            <a href="#positions" className="btn btn-outline public-hero-secondary">
              Explore Positions
            </a>
          </div>
        </div>
        <div className="public-hero-side" aria-label="Recruitment overview">
          <div className="public-hero-mark" aria-hidden="true">
            CF
          </div>
          <p className="public-hero-side-label">Your next chapter starts here</p>
          <p className="public-hero-side-text">
            Meet people, build skills, and make campus life better together.
          </p>
        </div>
      </section>

      <section className="public-timeline" aria-label="Recruitment timeline">
        <article className="public-timeline-item">
          <span className="public-timeline-label">Applications open</span>
          <strong>{formatDate(campaign.openingDate)}</strong>
        </article>
        <article className="public-timeline-item">
          <span className="public-timeline-label">Application deadline</span>
          <strong>{formatDate(campaign.closingDate)}</strong>
        </article>
        <article className="public-timeline-item">
          <span className="public-timeline-label">Interview date</span>
          <strong>{formatDate(campaign.interviewDate)}</strong>
        </article>
      </section>

      <section className="public-about" aria-labelledby="about-title">
        <div className="public-section-heading">
          <p className="public-eyebrow">Get to know us</p>
          <h2 id="about-title">Be part of something meaningful</h2>
          <p>
            Explore the opportunities available in this recruitment round and find the role that
            fits your interests.
          </p>
        </div>
        <div className="public-stats">
          <article className="public-stat-card">
            <strong>{Object.keys(departments).length}</strong>
            <span>Departments</span>
          </article>
          <article className="public-stat-card">
            <strong>{positions.length}</strong>
            <span>Open positions</span>
          </article>
          <article className="public-stat-card">
            <strong>{totalQuota}</strong>
            <span>Available places</span>
          </article>
        </div>
      </section>

      <section
        className="public-positions-section"
        id="positions"
        aria-labelledby="positions-title"
      >
        <div className="public-section-heading public-section-heading-row">
          <div>
            <p className="public-eyebrow">Find your place</p>
            <h2 id="positions-title">Explore available positions</h2>
            <p>Each team brings a different set of skills and ideas to the club.</p>
          </div>
          <span className="badge badge-info">{positions.length} positions available</span>
        </div>

        {positions.length === 0 ? (
          <EmptyState
            title="No positions available right now"
            message="The campaign is published, but there are currently no positions to display. Please check again later."
          />
        ) : (
          <div className="public-departments">
            {Object.entries(departments).map(([department, departmentPositions]) => (
              <section
                className="public-department"
                key={department}
                aria-labelledby={`department-${department.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}
              >
                <div className="public-department-heading">
                  <h3 id={`department-${department.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>
                    {department}
                  </h3>
                  <span>
                    {departmentPositions.length}{' '}
                    {departmentPositions.length === 1 ? 'position' : 'positions'}
                  </span>
                </div>
                <div className="public-position-grid">
                  {departmentPositions.map((position) => (
                    <article
                      className="public-position-card"
                      key={position.id || `${department}-${position.title}`}
                    >
                      <div className="public-position-card-top">
                        <span className="public-position-icon" aria-hidden="true">
                          ✦
                        </span>
                        <span className="badge badge-info">
                          {Number(position.quota) || 0}{' '}
                          {Number(position.quota) === 1 ? 'place' : 'places'}
                        </span>
                      </div>
                      <h4>{position.title}</h4>
                      <p>{position.description}</p>
                      {position.requirements && (
                        <div className="public-requirements">
                          <strong>What we&apos;re looking for</strong>
                          <p>{position.requirements}</p>
                        </div>
                      )}
                      <Link
                        to={applicationsOpen ? applyPath : '#instructions'}
                        className="public-position-link"
                      >
                        {applicationsOpen
                          ? 'Apply for this position'
                          : 'View application instructions'}{' '}
                        <span aria-hidden="true">→</span>
                      </Link>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>

      <section
        className="public-instructions"
        id="instructions"
        aria-labelledby="instructions-title"
      >
        <div className="public-instructions-copy">
          <p className="public-eyebrow">A few things to prepare</p>
          <h2 id="instructions-title">How to apply</h2>
          <p>Read the campaign instructions before starting your application.</p>
          <div className="public-instructions-text">{campaign.instructions}</div>
        </div>
        <div className="public-instructions-action">
          <span className="public-instructions-number" aria-hidden="true">
            01
          </span>
          <h3>Ready to join us?</h3>
          <p>
            {applicationsOpen
              ? 'Choose a position and tell us why you would like to be part of the team.'
              : 'Applications for this recruitment round are currently closed.'}
          </p>
          {applicationsOpen ? (
            <Link to={applyPath} className="btn btn-primary">
              Start your application →
            </Link>
          ) : (
            <span className="badge badge-warning">Applications Closed</span>
          )}
        </div>
      </section>
    </>
  );
}

export function PublicCampaignPage() {
  const { isAuthenticated, user } = useAuth();
  const [campaign, setCampaign] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isNotPublished, setIsNotPublished] = useState(false);
  const requestControllerRef = useRef(null);
  const applyPath = '/apply';

  useDocumentTitle(campaign?.name || 'Recruitment Campaign');

  const loadCampaign = useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setIsLoading(true);
    setLoadError(null);
    setIsNotPublished(false);

    try {
      const response = await apiClient.get('/campaign/public', { signal: controller.signal });
      setCampaign(response?.campaign || null);
      if (!response?.campaign) {
        setLoadError(new Error('The campaign response did not contain campaign information.'));
      }
    } catch (error) {
      if (error?.name === 'AbortError') return;
      setCampaign(null);
      if (
        error instanceof ApiError &&
        error.status === 404 &&
        error.code === 'CAMPAIGN_NOT_PUBLISHED'
      ) {
        setIsNotPublished(true);
      } else {
        setLoadError(error);
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaign();
    return () => requestControllerRef.current?.abort();
  }, [loadCampaign]);

  return (
    <div className="public-site">
      <a href="#public-main" className="skip-link">
        Skip to main content
      </a>
      <CampaignHeader
        isAuthenticated={isAuthenticated}
        user={user}
        applyPath={applyPath}
        applicationsOpen={campaign?.applicationsOpen === true}
      />
      <main className="public-main" id="public-main" tabIndex={-1}>
        {isLoading ? (
          <div className="public-state-container">
            <LoadingState
              title="Loading campaign"
              message="Fetching the latest recruitment information..."
            />
          </div>
        ) : loadError ? (
          <div className="public-state-container">
            <ErrorState
              title="Unable to load the campaign"
              message={
                loadError.message || 'Something went wrong while loading the recruitment campaign.'
              }
              onRetry={loadCampaign}
            />
          </div>
        ) : isNotPublished ? (
          <div className="public-state-container">
            <EmptyState
              title="No recruitment campaign is published yet"
              message="There is no public recruitment campaign available at the moment. Please check back later."
            />
          </div>
        ) : campaign ? (
          <div className="public-content">
            <CampaignContent campaign={campaign} applyPath={applyPath} />
          </div>
        ) : null}
      </main>
      <PublicFooter />
    </div>
  );
}
