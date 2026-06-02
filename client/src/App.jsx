import { useEffect, useMemo, useState } from 'react';
import { API_URL, apiRequest } from './api';

const initialAuthForm = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  role: 'user',
};

const blankParkingForm = {
  code: '',
  parkingName: '',
  totalSpaces: '',
  location: '',
  feePerHour: '',
};

const blankEntryForm = {
  plateNumber: '',
  parkingCode: '',
  entryDateTime: '',
};

const blankExitForm = {
  entryId: '',
  exitDateTime: '',
};

function formatDateTime(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function currency(value) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'RWF',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function dateTimeLocalValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('restful_fire_token') || '');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [activeTab, setActiveTab] = useState('parkings');
  const [authForm, setAuthForm] = useState(initialAuthForm);
  const [parkingForm, setParkingForm] = useState(blankParkingForm);
  const [entryForm, setEntryForm] = useState(blankEntryForm);
  const [exitForm, setExitForm] = useState(blankExitForm);
  const [parkings, setParkings] = useState([]);
  const [entries, setEntries] = useState([]);
  const [parkingMeta, setParkingMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [entryMeta, setEntryMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [parkingPage, setParkingPage] = useState(1);
  const [entryPage, setEntryPage] = useState(1);
  const [lastTicket, setLastTicket] = useState(null);
  const [lastBill, setLastBill] = useState(null);
  const [reportRange, setReportRange] = useState({
    from: '',
    to: '',
  });
  const [outgoingReport, setOutgoingReport] = useState({ rows: [], meta: null, summary: null });
  const [enteredReport, setEnteredReport] = useState({ rows: [], meta: null });
  const [reportPage, setReportPage] = useState(1);

  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'admin' || user?.role === 'parking_attendant';

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function loadMe() {
      try {
        setLoading(true);
        const response = await apiRequest('/auth/me', { token });
        if (cancelled) return;
        setUser(response.user);
        await Promise.all([loadParkings(token, 1), loadEntries(token, 1)]);
      } catch (err) {
        if (!cancelled) {
          logout();
          setError(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMe();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function loadParkings(activeToken = token, page = parkingPage) {
    const response = await apiRequest(`/parkings?page=${page}&limit=10`, { token: activeToken });
    setParkings(response.data);
    setParkingMeta(response.meta);
    setParkingPage(page);
    return response;
  }

  async function loadEntries(activeToken = token, page = entryPage) {
    const response = await apiRequest(`/entries?page=${page}&limit=10`, { token: activeToken });
    setEntries(response.data);
    setEntryMeta(response.meta);
    setEntryPage(page);
    return response;
  }

  async function loadOutgoingReport(page = reportPage) {
    const qs = new URLSearchParams({
      from: reportRange.from,
      to: reportRange.to,
      page: String(page),
      limit: '10',
    });
    const response = await apiRequest(`/reports/outgoing?${qs.toString()}`, { token });
    setOutgoingReport({
      rows: response.data,
      meta: response.meta,
      summary: response.summary,
    });
    setEnteredReport({ rows: [], meta: null });
    setReportPage(page);
  }

  async function loadEnteredReport(page = reportPage) {
    const qs = new URLSearchParams({
      from: reportRange.from,
      to: reportRange.to,
      page: String(page),
      limit: '10',
    });
    const response = await apiRequest(`/reports/entered?${qs.toString()}`, { token });
    setEnteredReport({
      rows: response.data,
      meta: response.meta,
    });
    setOutgoingReport({ rows: [], meta: null, summary: null });
    setReportPage(page);
  }

  function logout() {
    localStorage.removeItem('restful_fire_token');
    setToken('');
    setUser(null);
    setParkings([]);
    setEntries([]);
    setLastTicket(null);
    setLastBill(null);
    setOutgoingReport({ rows: [], meta: null, summary: null });
    setEnteredReport({ rows: [], meta: null });
    setParkingPage(1);
    setEntryPage(1);
    setReportPage(1);
    setMessage('');
  }

  async function onSubmitAuth(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const path = authMode === 'login' ? '/auth/login' : '/auth/signup';
      const payload =
        authMode === 'login'
          ? { email: authForm.email, password: authForm.password }
          : authForm;
      const response = await apiRequest(path, { method: 'POST', body: payload });
      localStorage.setItem('restful_fire_token', response.token);
      setToken(response.token);
      setUser(response.user);
      setMessage(`Welcome, ${response.user.firstName}.`);
      setAuthForm(initialAuthForm);
    } catch (err) {
      setError(err.message);
    }
  }

  async function onCreateParking(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const response = await apiRequest('/parkings', {
        method: 'POST',
        token,
        body: parkingForm,
      });
      setMessage(`Parking ${response.parking.code} created.`);
      setParkingForm(blankParkingForm);
      await loadParkings(token, 1);
    } catch (err) {
      setError(err.message);
    }
  }

  async function onRegisterEntry(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const response = await apiRequest('/entries', {
        method: 'POST',
        token,
        body: {
          ...entryForm,
          entryDateTime: entryForm.entryDateTime || undefined,
        },
      });
      setLastTicket(response.ticket);
      setMessage(response.message);
      setEntryForm(blankEntryForm);
      await Promise.all([loadParkings(token, parkingPage), loadEntries(token, 1)]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function onRegisterExit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const response = await apiRequest(`/entries/${exitForm.entryId}/exit`, {
        method: 'POST',
        token,
        body: {
          exitDateTime: exitForm.exitDateTime || undefined,
        },
      });
      setLastBill(response.bill);
      setMessage(response.message);
      setExitForm(blankExitForm);
      await Promise.all([loadParkings(token, parkingPage), loadEntries(token, 1)]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitOutgoingReport(event) {
    event.preventDefault();
    setError('');
    try {
      await loadOutgoingReport(1);
      setActiveTab('reports');
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitEnteredReport(event) {
    event.preventDefault();
    setError('');
    try {
      await loadEnteredReport(1);
      setActiveTab('reports');
    } catch (err) {
      setError(err.message);
    }
  }

  const reportFromNow = useMemo(() => dateTimeLocalValue(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)), []);
  const reportToNow = useMemo(() => dateTimeLocalValue(new Date()), []);

  useEffect(() => {
    if (!reportRange.from && !reportRange.to) {
      setReportRange({
        from: reportFromNow,
        to: reportToNow,
      });
    }
  }, [reportFromNow, reportToNow, reportRange.from, reportRange.to]);

  if (!token || !user) {
    if (loading && token) {
      return (
        <div className="shell auth-shell">
          <section className="hero">
            <p className="eyebrow">Restful Fire</p>
            <h1>Loading your dashboard...</h1>
            <p>We are checking your JWT and preparing the parking workspace.</p>
          </section>
          <section className="panel auth-panel">
            <p className="muted">Please wait a moment.</p>
          </section>
        </div>
      );
    }

    return (
      <div className="shell auth-shell">
        <section className="hero">
          <p className="eyebrow">XWZ LTD parking management</p>
          <h1>Track parking, tickets, exits, and revenue in one place.</h1>
          <p>
            This build uses PostgreSQL, JWT auth, and a React dashboard with no Docker anywhere in the setup.
          </p>
          <div className="hero-grid">
            <div>
              <strong>Backend</strong>
              <span>Express + PostgreSQL + Swagger</span>
            </div>
            <div>
              <strong>Frontend</strong>
              <span>React + Vite</span>
            </div>
            <div>
              <strong>API</strong>
              <span>{API_URL}</span>
            </div>
          </div>
        </section>

        <section className="panel auth-panel">
          <div className="tab-row auth-tabs">
            <button className={authMode === 'login' ? 'tab active' : 'tab'} onClick={() => setAuthMode('login')}>
              Login
            </button>
            <button className={authMode === 'signup' ? 'tab active' : 'tab'} onClick={() => setAuthMode('signup')}>
              Sign up
            </button>
          </div>

          <form className="form-grid" onSubmit={onSubmitAuth}>
            {authMode === 'signup' && (
              <>
                <label>
                  First name
                  <input value={authForm.firstName} onChange={(e) => setAuthForm({ ...authForm, firstName: e.target.value })} />
                </label>
                <label>
                  Last name
                  <input value={authForm.lastName} onChange={(e) => setAuthForm({ ...authForm, lastName: e.target.value })} />
                </label>
                <label>
                  Role
                  <select value={authForm.role} onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}>
                    <option value="user">User</option>
                    <option value="parking_attendant">Parking attendant</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
              </>
            )}

            <label>
              Email
              <input type="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
            </label>
            <label>
              Password
              <input type="password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
            </label>

            <button className="primary" type="submit">
              {authMode === 'login' ? 'Login' : 'Create account'}
            </button>
          </form>

          <p className="status success">{message}</p>
          <p className="status error">{error}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Restful Fire dashboard</p>
          <h1>Welcome, {user.firstName}</h1>
          <p className="muted">
            Logged in as <strong>{user.role}</strong>. Manage parking flow and review activity without leaving the app.
          </p>
        </div>
        <div className="topbar-actions">
          <span className="chip">{user.email}</span>
          <button className="secondary" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <div className="notice-row">
        {message ? <div className="status success">{message}</div> : null}
        {error ? <div className="status error">{error}</div> : null}
      </div>

      <nav className="tab-row">
        <button className={activeTab === 'parkings' ? 'tab active' : 'tab'} onClick={() => setActiveTab('parkings')}>
          Parkings
        </button>
        {isStaff && (
          <>
            <button className={activeTab === 'entry' ? 'tab active' : 'tab'} onClick={() => setActiveTab('entry')}>
              Car entry
            </button>
            <button className={activeTab === 'exit' ? 'tab active' : 'tab'} onClick={() => setActiveTab('exit')}>
              Car exit
            </button>
            <button className={activeTab === 'entries' ? 'tab active' : 'tab'} onClick={() => setActiveTab('entries')}>
              Entries
            </button>
          </>
        )}
        {isAdmin && (
          <>
            <button className={activeTab === 'parking-form' ? 'tab active' : 'tab'} onClick={() => setActiveTab('parking-form')}>
              New parking
            </button>
            <button className={activeTab === 'reports' ? 'tab active' : 'tab'} onClick={() => setActiveTab('reports')}>
              Reports
            </button>
          </>
        )}
      </nav>

      <main className="content-grid">
        {activeTab === 'parkings' && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Parking spaces</h2>
                <p className="muted">Available spaces update automatically after each entry and exit.</p>
              </div>
              <button className="secondary" onClick={() => loadParkings(token, parkingPage)}>
                Refresh
              </button>
            </div>
            <Table
              columns={['Code', 'Name', 'Location', 'Fee/hour', 'Total', 'Available']}
              rows={parkings.map((parking) => [
                parking.code,
                parking.parking_name,
                parking.location,
                currency(parking.fee_per_hour),
                parking.total_spaces,
                parking.available_spaces,
              ])}
            />
            <Pager meta={parkingMeta} onPrev={() => loadParkings(token, Math.max(1, parkingPage - 1))} onNext={() => loadParkings(token, Math.min(parkingMeta.totalPages, parkingPage + 1))} />
          </section>
        )}

        {activeTab === 'parking-form' && isAdmin && (
          <section className="panel">
            <h2>Register parking</h2>
            <form className="form-grid" onSubmit={onCreateParking}>
              <label>
                Code
                <input value={parkingForm.code} onChange={(e) => setParkingForm({ ...parkingForm, code: e.target.value })} />
              </label>
              <label>
                Parking name
                <input value={parkingForm.parkingName} onChange={(e) => setParkingForm({ ...parkingForm, parkingName: e.target.value })} />
              </label>
              <label>
                Total spaces
                <input type="number" min="0" value={parkingForm.totalSpaces} onChange={(e) => setParkingForm({ ...parkingForm, totalSpaces: e.target.value })} />
              </label>
              <label>
                Location
                <input value={parkingForm.location} onChange={(e) => setParkingForm({ ...parkingForm, location: e.target.value })} />
              </label>
              <label>
                Fee per hour
                <input type="number" min="0" step="0.01" value={parkingForm.feePerHour} onChange={(e) => setParkingForm({ ...parkingForm, feePerHour: e.target.value })} />
              </label>
              <button className="primary" type="submit">
                Save parking
              </button>
            </form>
          </section>
        )}

        {activeTab === 'entry' && isStaff && (
          <section className="panel">
            <h2>Register car entry</h2>
            <form className="form-grid" onSubmit={onRegisterEntry}>
              <label>
                Plate number
                <input value={entryForm.plateNumber} onChange={(e) => setEntryForm({ ...entryForm, plateNumber: e.target.value })} />
              </label>
              <label>
                Parking code
                <input value={entryForm.parkingCode} onChange={(e) => setEntryForm({ ...entryForm, parkingCode: e.target.value })} />
              </label>
              <label>
                Entry date and time
                <input type="datetime-local" value={entryForm.entryDateTime} onChange={(e) => setEntryForm({ ...entryForm, entryDateTime: e.target.value })} />
              </label>
              <button className="primary" type="submit">
                Generate ticket
              </button>
            </form>
            {lastTicket && (
              <div className="ticket">
                <h3>Ticket generated</h3>
                <pre>{JSON.stringify(lastTicket, null, 2)}</pre>
              </div>
            )}
          </section>
        )}

        {activeTab === 'exit' && isStaff && (
          <section className="panel">
            <h2>Register car exit</h2>
            <form className="form-grid" onSubmit={onRegisterExit}>
              <label>
                Entry ID
                <input type="number" min="1" value={exitForm.entryId} onChange={(e) => setExitForm({ ...exitForm, entryId: e.target.value })} />
              </label>
              <label>
                Exit date and time
                <input type="datetime-local" value={exitForm.exitDateTime} onChange={(e) => setExitForm({ ...exitForm, exitDateTime: e.target.value })} />
              </label>
              <button className="primary" type="submit">
                Generate bill
              </button>
            </form>
            {lastBill && (
              <div className="ticket">
                <h3>Bill generated</h3>
                <pre>{JSON.stringify(lastBill, null, 2)}</pre>
              </div>
            )}
          </section>
        )}

        {activeTab === 'entries' && isStaff && (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Car entries</h2>
                <p className="muted">The list is paginated and shows each ticket with its parking assignment.</p>
              </div>
              <button className="secondary" onClick={() => loadEntries(token, entryPage)}>
                Refresh
              </button>
            </div>
            <Table
              columns={['Ticket', 'Plate', 'Parking', 'Entry', 'Exit', 'Charge']}
              rows={entries.map((entry) => [
                entry.ticket_number,
                entry.plate_number,
                `${entry.parking_code} - ${entry.parking_name}`,
                formatDateTime(entry.entry_datetime),
                entry.exit_datetime ? formatDateTime(entry.exit_datetime) : 'Open',
                currency(entry.charged_amount),
              ])}
            />
            <Pager meta={entryMeta} onPrev={() => loadEntries(token, Math.max(1, entryPage - 1))} onNext={() => loadEntries(token, Math.min(entryMeta.totalPages, entryPage + 1))} />
          </section>
        )}

        {activeTab === 'reports' && isAdmin && (
          <section className="panel">
            <h2>Reports</h2>
            <form className="report-grid" onSubmit={submitOutgoingReport}>
              <label>
                From
                <input
                  type="datetime-local"
                  value={reportRange.from}
                  onChange={(e) => setReportRange({ ...reportRange, from: e.target.value })}
                />
              </label>
              <label>
                To
                <input
                  type="datetime-local"
                  value={reportRange.to}
                  onChange={(e) => setReportRange({ ...reportRange, to: e.target.value })}
                />
              </label>
              <button className="primary" type="submit">
                Load outgoing
              </button>
              <button className="secondary" type="button" onClick={submitEnteredReport}>
                Load entered
              </button>
            </form>

            {outgoingReport.rows.length > 0 && (
              <div className="report-block">
                <div className="panel-head">
                  <div>
                    <h3>Outgoing cars</h3>
                    <p className="muted">Total charged: {currency(outgoingReport.summary?.totalAmount)}</p>
                  </div>
                </div>
                <Table
                  columns={['Ticket', 'Plate', 'Parking', 'Exit', 'Charge']}
                  rows={outgoingReport.rows.map((row) => [
                    row.ticket_number,
                    row.plate_number,
                    `${row.parking_code} - ${row.parking_name}`,
                    formatDateTime(row.exit_datetime),
                    currency(row.charged_amount),
                  ])}
                />
                {outgoingReport.meta && (
                  <Pager
                    meta={outgoingReport.meta}
                    onPrev={() => loadOutgoingReport(Math.max(1, (outgoingReport.meta?.page || 1) - 1))}
                    onNext={() => loadOutgoingReport(Math.min(outgoingReport.meta.totalPages, (outgoingReport.meta?.page || 1) + 1))}
                  />
                )}
              </div>
            )}

            {enteredReport.rows.length > 0 && (
              <div className="report-block">
                <div className="panel-head">
                  <div>
                    <h3>Entered cars</h3>
                    <p className="muted">All entries created in the selected range.</p>
                  </div>
                </div>
                <Table
                  columns={['Ticket', 'Plate', 'Parking', 'Entry', 'Status']}
                  rows={enteredReport.rows.map((row) => [
                    row.ticket_number,
                    row.plate_number,
                    `${row.parking_code} - ${row.parking_name}`,
                    formatDateTime(row.entry_datetime),
                    row.exit_datetime ? 'Exited' : 'Still inside',
                  ])}
                />
                {enteredReport.meta && (
                  <Pager
                    meta={enteredReport.meta}
                    onPrev={() => loadEnteredReport(Math.max(1, (enteredReport.meta?.page || 1) - 1))}
                    onNext={() => loadEnteredReport(Math.min(enteredReport.meta.totalPages, (enteredReport.meta?.page || 1) + 1))}
                  />
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function Table({ columns, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length} className="empty">
                No records yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Pager({ meta, onPrev, onNext }) {
  if (!meta || meta.totalPages <= 1) {
    return <p className="muted pager-text">Page {meta?.page || 1} of {meta?.totalPages || 1}</p>;
  }

  return (
    <div className="pager">
      <p className="muted">
        Page {meta.page} of {meta.totalPages} | {meta.total} records
      </p>
      <div className="pager-actions">
        <button className="secondary" onClick={onPrev} disabled={meta.page <= 1}>
          Previous
        </button>
        <button className="secondary" onClick={onNext} disabled={meta.page >= meta.totalPages}>
          Next
        </button>
      </div>
    </div>
  );
}

export default App;
