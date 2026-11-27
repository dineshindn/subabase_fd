import { useCallback, useEffect, useState } from 'react';
import {
  createUser,
  deleteUser,
  getDepartments,
  getUsers,
  updateUser,
} from '../api/client';
import DataTable from '../components/DataTable';
import FormField from '../components/FormField';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { useToast } from '../context/ToastContext';

const emptyForm = {
  name: '',
  email: '',
  department_id: '',
};

function validateForm(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  if (!form.email.trim()) errors.email = 'Email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'Enter a valid email';
  }
  if (!form.department_id) errors.department_id = 'Department is required';
  return errors;
}

export default function Users() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 5,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getUsers({
        search,
        department_id: departmentFilter,
        page: pagination.page,
        limit: pagination.limit,
      });
      setUsers(response.data);
      setPagination((current) => ({ ...current, ...response.pagination }));
    } catch (err) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, pagination.page, pagination.limit]);

  useEffect(() => {
    getDepartments()
      .then((response) => setDepartments(response.data))
      .catch((err) => showToast(err.message || 'Failed to load departments', 'error'));
  }, [showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormErrors({});
    setModalOpen(true);
  }

  function openEdit(user) {
    setEditing(user);
    setForm({
      name: user.name,
      email: user.email,
      department_id: String(user.department_id),
    });
    setFormErrors({});
    setModalOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validateForm(form);
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        department_id: Number(form.department_id),
      };
      if (editing) {
        await updateUser(editing.id, payload);
        showToast('User updated successfully');
      } else {
        await createUser(payload);
        showToast('User created successfully');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Failed to save user', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deletingUser) return;
    try {
      await deleteUser(deletingUser.id);
      showToast('User deleted successfully');
      setDeletingUser(null);
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Failed to delete user', 'error');
    }
  }

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    {
      key: 'department_name',
      label: 'Department',
      render: (row) => <span className="badge">{row.department_name}</span>,
    },
    {
      key: 'created_at',
      label: 'Created',
      render: (row) => new Date(row.created_at).toLocaleDateString(),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="actions">
          <button type="button" className="btn btn-ghost" onClick={() => openEdit(row)}>
            Edit
          </button>
          <button
            type="button"
            className="btn btn-ghost danger"
            onClick={() => setDeletingUser(row)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Users</h1>
          <p>Search, filter, and manage users linked to departments.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          Add User
        </button>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            placeholder="Search name or email"
            value={search}
            onChange={(event) => {
              setPagination((current) => ({ ...current, page: 1 }));
              setSearch(event.target.value);
            }}
          />
          <select
            value={departmentFilter}
            onChange={(event) => {
              setPagination((current) => ({ ...current, page: 1 }));
              setDepartmentFilter(event.target.value);
            }}
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.department_name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading-state">Loading users…</div>
        ) : (
          <>
            <DataTable columns={columns} rows={users} />
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={(page) =>
                setPagination((current) => ({ ...current, page }))
              }
            />
          </>
        )}
      </section>

      {modalOpen ? (
        <Modal
          title={editing ? 'Edit User' : 'Add User'}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="user-form"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <p className="modal-copy">
            Assign each user to exactly one department.
          </p>
          <form id="user-form" onSubmit={handleSubmit}>
            <FormField
              label="Name"
              name="name"
              value={form.name}
              error={formErrors.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
            <FormField
              label="Email"
              name="email"
              type="email"
              value={form.email}
              error={formErrors.email}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
            />
            <FormField
              label="Department"
              name="department_id"
              error={formErrors.department_id}
            >
              <select
                id="department_id"
                name="department_id"
                value={form.department_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    department_id: event.target.value,
                  }))
                }
              >
                <option value="">Select department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.department_name}
                  </option>
                ))}
              </select>
            </FormField>
          </form>
        </Modal>
      ) : null}

      {deletingUser ? (
        <Modal
          title="Delete User"
          onClose={() => setDeletingUser(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingUser(null)}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDelete}>
                Delete
              </button>
            </>
          }
        >
          <p className="modal-copy">
            Delete <strong>{deletingUser.name}</strong>? This cannot be undone.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
