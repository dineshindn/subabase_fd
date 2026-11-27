import { useCallback, useEffect, useState } from 'react';
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  updateDepartment,
} from '../api/client';
import DataTable from '../components/DataTable';
import FormField from '../components/FormField';
import Modal from '../components/Modal';
import { useToast } from '../context/ToastContext';

const emptyForm = {
  department_name: '',
  description: '',
};

function validateForm(form) {
  const errors = {};
  if (!form.department_name.trim()) {
    errors.department_name = 'Department name is required';
  }
  return errors;
}

export default function Departments() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deletingDept, setDeletingDept] = useState(null);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getDepartments();
      setDepartments(response.data);
    } catch (err) {
      setError(err.message || 'Failed to load departments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormErrors({});
    setModalOpen(true);
  }

  function openEdit(department) {
    setEditing(department);
    setForm({
      department_name: department.department_name,
      description: department.description || '',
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
        department_name: form.department_name.trim(),
        description: form.description.trim() || null,
      };
      if (editing) {
        await updateDepartment(editing.id, payload);
        showToast('Department updated successfully');
      } else {
        await createDepartment(payload);
        showToast('Department created successfully');
      }
      setModalOpen(false);
      await loadDepartments();
    } catch (err) {
      showToast(err.message || 'Failed to save department', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deletingDept) return;
    try {
      await deleteDepartment(deletingDept.id);
      showToast('Department deleted successfully');
      setDeletingDept(null);
      await loadDepartments();
    } catch (err) {
      showToast(err.message || 'Failed to delete department', 'error');
    }
  }

  const filtered = departments.filter((department) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      department.department_name.toLowerCase().includes(term) ||
      (department.description || '').toLowerCase().includes(term)
    );
  });

  const columns = [
    { key: 'department_name', label: 'Department' },
    {
      key: 'description',
      label: 'Description',
      render: (row) => row.description || '—',
    },
    {
      key: 'user_count',
      label: 'Users',
      render: (row) => <span className="badge">{row.user_count}</span>,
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
            onClick={() => setDeletingDept(row)}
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
          <h1>Departments</h1>
          <p>Create and maintain departments used by user records.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          Add Department
        </button>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            placeholder="Search departments"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {loading ? (
          <div className="loading-state">Loading departments…</div>
        ) : (
          <DataTable columns={columns} rows={filtered} />
        )}
      </section>

      {modalOpen ? (
        <Modal
          title={editing ? 'Edit Department' : 'Add Department'}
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
                form="department-form"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <p className="modal-copy">
            Departments can contain many users. Deleting is blocked while users remain assigned.
          </p>
          <form id="department-form" onSubmit={handleSubmit}>
            <FormField
              label="Department name"
              name="department_name"
              value={form.department_name}
              error={formErrors.department_name}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  department_name: event.target.value,
                }))
              }
            />
            <FormField
              label="Description"
              name="description"
              error={formErrors.description}
            >
              <textarea
                id="description"
                name="description"
                rows="4"
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </FormField>
          </form>
        </Modal>
      ) : null}

      {deletingDept ? (
        <Modal
          title="Delete Department"
          onClose={() => setDeletingDept(null)}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingDept(null)}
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
            Delete <strong>{deletingDept.department_name}</strong>? This is only allowed when
            no users belong to the department.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
