import { supabase } from '../lib/supabase';

function throwFromError(error, fallback = 'Request failed') {
  const err = new Error(error?.message || fallback);
  err.status = 500;
  err.code = error?.code;

  if (error?.code === '23505') {
    err.status = 409;
    if (/email/i.test(error.message || '')) err.message = 'Email already exists';
    else if (/department_name/i.test(error.message || '')) {
      err.message = 'Department name already exists';
    } else {
      err.message = 'Duplicate record';
    }
  } else if (error?.code === '23503') {
    err.status = 400;
    err.message = 'Related record not found';
  } else if (error?.code === 'PGRST116') {
    err.status = 404;
    err.message = 'Record not found';
  }

  throw err;
}

function withUserCount(row) {
  const countValue = Array.isArray(row.users) ? row.users[0]?.count : row.users?.count;
  const { users, ...department } = row;
  return {
    ...department,
    user_count: Number(countValue || 0),
  };
}

function mapUser(row) {
  const { departments, ...user } = row;
  return {
    ...user,
    department_name: departments?.department_name || null,
  };
}

export async function getDashboardStats() {
  const [usersResult, departmentsResult, byDeptResult] = await Promise.all([
    supabase.from('users').select('id', { count: 'exact', head: true }),
    supabase.from('departments').select('id', { count: 'exact', head: true }),
    supabase
      .from('departments')
      .select('id, department_name, users(count)')
      .order('department_name', { ascending: true }),
  ]);

  if (usersResult.error) throwFromError(usersResult.error);
  if (departmentsResult.error) throwFromError(departmentsResult.error);
  if (byDeptResult.error) throwFromError(byDeptResult.error);

  const usersByDepartment = (byDeptResult.data || [])
    .map((row) => {
      const countValue = Array.isArray(row.users)
        ? row.users[0]?.count
        : row.users?.count;
      return {
        id: row.id,
        department_name: row.department_name,
        user_count: Number(countValue || 0),
      };
    })
    .sort(
      (a, b) =>
        b.user_count - a.user_count ||
        a.department_name.localeCompare(b.department_name)
    );

  return {
    success: true,
    data: {
      totalUsers: usersResult.count || 0,
      totalDepartments: departmentsResult.count || 0,
      usersByDepartment,
    },
  };
}

export async function getDepartments() {
  const { data, error } = await supabase
    .from('departments')
    .select('id, department_name, description, created_at, updated_at, users(count)')
    .order('department_name', { ascending: true });

  if (error) throwFromError(error);
  return { success: true, data: (data || []).map(withUserCount) };
}

export async function createDepartment(payload) {
  const { data, error } = await supabase
    .from('departments')
    .insert({
      department_name: payload.department_name,
      description: payload.description || null,
    })
    .select('id')
    .single();

  if (error) throwFromError(error);

  const list = await getDepartments();
  const created = list.data.find((item) => item.id === data.id);
  return { success: true, message: 'Department created', data: created };
}

export async function updateDepartment(id, payload) {
  const { error } = await supabase
    .from('departments')
    .update({
      department_name: payload.department_name,
      description: payload.description || null,
    })
    .eq('id', id);

  if (error) throwFromError(error);

  const list = await getDepartments();
  const updated = list.data.find((item) => Number(item.id) === Number(id));
  if (!updated) {
    const err = new Error('Department not found');
    err.status = 404;
    throw err;
  }
  return { success: true, message: 'Department updated', data: updated };
}

export async function deleteDepartment(id) {
  const { count, error: countError } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true })
    .eq('department_id', id);

  if (countError) throwFromError(countError);
  if (count > 0) {
    const err = new Error('Cannot delete department while users are assigned to it');
    err.status = 409;
    throw err;
  }

  const { error } = await supabase.from('departments').delete().eq('id', id);
  if (error) throwFromError(error);
  return { success: true, message: 'Department deleted', data: { id: Number(id) } };
}

export async function getUsers(params = {}) {
  const pageNum = Math.max(1, Number(params.page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(params.limit) || 10));
  const from = (pageNum - 1) * limitNum;
  const to = from + limitNum - 1;

  let query = supabase
    .from('users')
    .select(
      'id, name, email, department_id, created_at, updated_at, departments(department_name)',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (params.search) {
    query = query.or(
      `name.ilike.%${params.search}%,email.ilike.%${params.search}%`
    );
  }

  if (params.department_id) {
    query = query.eq('department_id', Number(params.department_id));
  }

  const { data, error, count } = await query;
  if (error) throwFromError(error);

  const total = count || 0;
  return {
    success: true,
    data: (data || []).map(mapUser),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
}

export async function createUser(payload) {
  const { data, error } = await supabase
    .from('users')
    .insert({
      name: payload.name,
      email: payload.email,
      department_id: Number(payload.department_id),
    })
    .select(
      'id, name, email, department_id, created_at, updated_at, departments(department_name)'
    )
    .single();

  if (error) throwFromError(error);
  return {
    success: true,
    message: 'User created',
    data: mapUser(data),
  };
}

export async function updateUser(id, payload) {
  const { data, error } = await supabase
    .from('users')
    .update({
      name: payload.name,
      email: payload.email,
      department_id: Number(payload.department_id),
    })
    .eq('id', id)
    .select(
      'id, name, email, department_id, created_at, updated_at, departments(department_name)'
    )
    .single();

  if (error) throwFromError(error);
  return {
    success: true,
    message: 'User updated',
    data: mapUser(data),
  };
}

export async function deleteUser(id) {
  const { error } = await supabase.from('users').delete().eq('id', id);
  if (error) throwFromError(error);
  return { success: true, message: 'User deleted', data: { id: Number(id) } };
}
