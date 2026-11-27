import { useEffect, useState } from 'react';
import { getDashboardStats } from '../api/client';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const response = await getDashboardStats();
        if (active) setStats(response.data);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load dashboard');
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <div className="loading-state">Loading dashboard…</div>;
  if (error) return <div className="error-banner">{error}</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Overview</h1>
          <p>Live counts from MySQL for users and departments.</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Total Users</span>
          <strong>{stats.totalUsers}</strong>
        </div>
        <div className="stat-card">
          <span>Total Departments</span>
          <strong>{stats.totalDepartments}</strong>
        </div>
        <div className="stat-card">
          <span>Avg Users / Dept</span>
          <strong>
            {stats.totalDepartments
              ? (stats.totalUsers / stats.totalDepartments).toFixed(1)
              : '0'}
          </strong>
        </div>
      </div>

      <section className="panel">
        <h3>Department-wise user count</h3>
        <div className="dept-list">
          {stats.usersByDepartment.map((item) => (
            <div key={item.id} className="dept-row">
              <div>
                <strong>{item.department_name}</strong>
                <span>Department ID #{item.id}</span>
              </div>
              <span className="badge">{item.user_count} users</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
