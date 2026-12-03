import { useEffect, useState } from 'react'
import {
  getEmployees,
  getBranches,
  createEmployee,
  updateEmployee,
  deleteEmployee,
} from '../services/api'
import './Employees.css'

// ==================================================
// 1. EMPLOYEE ROLES
// ==================================================

const sampleRoles = [
  { roleId: 1, roleName: 'Administrator' },
  { roleId: 2, roleName: 'Claims Manager' },
  { roleId: 3, roleName: 'Claims Adjuster' },
  { roleId: 4, roleName: 'Branch Manager' },
  { roleId: 5, roleName: 'Finance Officer' },
]

// ==================================================
// 2. EMPTY FORM
// ==================================================

const emptyForm = {
  userName: '',
  email: '',
  password: '',
  roleId: '',
  branchId: '',
  approvalLimit: '',
  isActive: true,
}

// ==================================================
// 3. MAIN EMPLOYEES COMPONENT
// ==================================================

function Employees() {
  const [employees, setEmployees] = useState([])
  const [roles] = useState(sampleRoles)
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)

  const [searchTerm, setSearchTerm] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [selectedEmployee, setSelectedEmployee] = useState(null)
  const [message, setMessage] = useState('')

  const loggedInUserId = Number(localStorage.getItem('userId'))

  // ==================================================
  // 4. LOAD EMPLOYEES AND BRANCHES FROM DATABASE
  // ==================================================

  async function loadData() {
    try {
      setLoading(true)

      const [employeeData, branchData] = await Promise.all([
        getEmployees(),
        getBranches(),
      ])

      setEmployees(Array.isArray(employeeData) ? employeeData : [])
      setBranches(Array.isArray(branchData) ? branchData : [])
    } catch (error) {
      setMessage(error.message || 'Failed to load employees.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // ==================================================
  // 5. HANDLE FORM INPUTS
  // ==================================================

  function handleChange(event) {
    const { name, value, type, checked } = event.target

    setFormData(previous => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  // ==================================================
  // 6. OPEN ADD EMPLOYEE FORM
  // ==================================================

  function handleAdd() {
    setFormData({ ...emptyForm })
    setEditingId(null)
    setSelectedEmployee(null)
    setMessage('')
    setShowForm(true)
  }

  // ==================================================
  // 7. CLOSE FORM
  // ==================================================

  function closeForm() {
    setShowForm(false)
    setFormData({ ...emptyForm })
    setEditingId(null)
  }

  // ==================================================
  // 8. VALIDATE EMPLOYEE INFORMATION
  // ==================================================

  function validateForm() {
    if (!formData.userName.trim()) {
      return 'Please enter a username.'
    }

    if (!formData.email.trim()) {
      return 'Please enter an email address.'
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailPattern.test(formData.email.trim())) {
      return 'Please enter a valid email address.'
    }

    if (editingId === null && !formData.password) {
      return 'Please enter a password.'
    }

    if (formData.password && formData.password.length < 6) {
      return 'Password must contain at least 6 characters.'
    }

    if (!formData.roleId) {
      return 'Please select an employee role.'
    }

    if (
      formData.approvalLimit !== '' &&
      (!Number.isFinite(Number(formData.approvalLimit)) ||
        Number(formData.approvalLimit) < 0)
    ) {
      return 'Approval limit must be zero or greater.'
    }

    const duplicateUserName = employees.some(employee =>
      (employee.userName || '').toLowerCase() ===
        formData.userName.trim().toLowerCase() &&
      employee.userId !== editingId
    )

    if (duplicateUserName) {
      return 'This username is already registered.'
    }

    const duplicateEmail = employees.some(employee =>
      (employee.email || '').toLowerCase() ===
        formData.email.trim().toLowerCase() &&
      employee.userId !== editingId
    )

    if (duplicateEmail) {
      return 'This email address is already registered.'
    }

    // Protect the logged-in Administrator account.
    if (editingId === loggedInUserId) {
      const currentEmployee = employees.find(
        employee => employee.userId === editingId
      )

      if (
        currentEmployee?.roleId === 1 &&
        Number(formData.roleId) !== 1
      ) {
        return 'You cannot remove your own Administrator role.'
      }

      if (!formData.isActive) {
        return 'You cannot deactivate your own account.'
      }
    }

    return ''
  }

    // ==================================================
  // 9. SAVE OR UPDATE EMPLOYEE
  // ==================================================

  async function handleSubmit(event) {
    event.preventDefault()

    const validationError = validateForm()

    if (validationError) {
      setMessage(validationError)
      return
    }

    const employeeData = {
      userName: formData.userName.trim(),
      email: formData.email.trim(),
      roleId: Number(formData.roleId),
      branchId: formData.branchId
        ? Number(formData.branchId)
        : null,
      approvalLimit:
        formData.approvalLimit === ''
          ? null
          : Number(formData.approvalLimit),
      isActive: formData.isActive,
    }

    // Only send a password when creating or changing one.
    if (editingId === null || formData.password.trim() !== '') {
      employeeData.password = formData.password
    }

    try {
      if (editingId !== null) {
        await updateEmployee(editingId, employeeData)
      } else {
        await createEmployee(employeeData)
      }

      await loadData()

      setSelectedEmployee(null)
      setShowForm(false)
      setFormData({ ...emptyForm })
      setEditingId(null)

      setMessage(
        editingId !== null
          ? 'Employee updated successfully.'
          : 'Employee added successfully.'
      )
    } catch (error) {
      setMessage(error.message || 'Unable to save the employee.')
    }
  }

  // ==================================================
  // 10. EDIT EMPLOYEE
  // ==================================================

  function handleEdit(employee) {
    setFormData({
      userName: employee.userName,
      email: employee.email,
      password: '',
      roleId: String(employee.roleId),
      branchId: employee.branchId
        ? String(employee.branchId)
        : '',
      approvalLimit: employee.approvalLimit ?? '',
      isActive: employee.isActive,
    })

    setEditingId(employee.userId)
    setSelectedEmployee(null)
    setMessage('')
    setShowForm(true)
  }

  // ==================================================
  // 11. VIEW EMPLOYEE
  // ==================================================

  function handleView(employee) {
    setSelectedEmployee(employee)
    setShowForm(false)
    setMessage('')
  }

  // ==================================================
  // 12. DELETE OR DEACTIVATE EMPLOYEE
  // ==================================================

  async function handleDelete(employee) {
    if (employee.userId === loggedInUserId) {
      setMessage('You cannot delete your own account.')
      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${employee.userName}?`
    )

    if (!confirmed) return

    try {
      await deleteEmployee(employee.userId)

      setSelectedEmployee(null)
      await loadData()

      setMessage('Employee deleted successfully.')
    } catch (error) {
      const errorMessage =
        error.message || 'Unable to delete this employee.'

      if (errorMessage.toLowerCase().includes('already has work')) {
        const shouldDeactivate = window.confirm(
          `${errorMessage}\n\nWould you like to deactivate this employee instead?`
        )

        if (!shouldDeactivate) {
          setMessage(errorMessage)
          return
        }

        try {
          await updateEmployee(employee.userId, {
            userName: employee.userName,
            email: employee.email,
            roleId: employee.roleId,
            branchId: employee.branchId ?? null,
            approvalLimit: employee.approvalLimit ?? null,
            isActive: false,
          })

          setSelectedEmployee(null)
          await loadData()

          setMessage('Employee deactivated successfully.')
        } catch (updateError) {
          setMessage(
            updateError.message ||
            'Unable to deactivate this employee.'
          )
        }
      } else {
        setMessage(errorMessage)
      }
    }
  }

  // ==================================================
  // 13. SEARCH EMPLOYEES
  // ==================================================

  const filteredEmployees = employees.filter(employee => {
    const roleName = roles.find(
      role => role.roleId === employee.roleId
    )?.roleName || ''

    const branchName = branches.find(
      branch =>
        Number(branch.branchId) === Number(employee.branchId)
    )?.branchName || ''

    return [
      employee.userName,
      employee.email,
      roleName,
      branchName,
    ]
      .join(' ')
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  })

  // ==================================================
  // 14. EMPLOYEES PAGE DISPLAY
  // ==================================================

  return (
    <div className="employees-page">

      {/* Page heading */}
      <div className="employees-header">
        <div>
          <h1>Employees Management</h1>
          <p>
            Manage employee accounts, roles and branch assignments.
          </p>
        </div>

        <button
          type="button"
          className="add-employee-button"
          onClick={handleAdd}
        >
          + Add Employee
        </button>
      </div>

      {/* Success and error messages */}
      {message && (
        <div className="employee-message" role="status">
          {message}
        </div>
      )}

      {/* Search employees */}
      <div className="employees-search">
        <input
          type="text"
          placeholder="Search by username, email, role or branch..."
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
          aria-label="Search employees"
        />
      </div>

      {/* Add and edit form */}
      {showForm && (
        <div className="employee-form-container">
          <h2>
            {editingId !== null
              ? 'Edit Employee'
              : 'Add New Employee'}
          </h2>

          <form onSubmit={handleSubmit}>
            <div className="employee-form-grid">

              {/* Username */}
              <div className="employee-form-group">
                <label htmlFor="userName">Username *</label>

                <input
                  id="userName"
                  name="userName"
                  type="text"
                  value={formData.userName}
                  onChange={handleChange}
                  placeholder="Enter username"
                  autoComplete="off"
                  required
                />
              </div>

              {/* Email */}
              <div className="employee-form-group">
                <label htmlFor="email">Email Address *</label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter email address"
                  autoComplete="off"
                  required
                />
              </div>

                            {/* Password */}
              <div className="employee-form-group">
                <label htmlFor="password">
                  Password {editingId === null
                    ? '*'
                    : '(Leave blank to keep current password)'}
                </label>

                <input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={
                    editingId === null
                      ? 'Enter password (minimum 6 characters)'
                      : 'Enter a new password only if changing it'
                  }
                  autoComplete="new-password"
                  required={editingId === null}
                />
              </div>

              {/* Employee role */}
              <div className="employee-form-group">
                <label htmlFor="roleId">Employee Role *</label>

                <select
                  id="roleId"
                  name="roleId"
                  value={formData.roleId}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select employee role</option>

                  {roles.map(role => (
                    <option
                      key={role.roleId}
                      value={role.roleId}
                    >
                      {role.roleName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assigned branch */}
              <div className="employee-form-group">
                <label htmlFor="branchId">Assigned Branch</label>

                <select
                  id="branchId"
                  name="branchId"
                  value={formData.branchId}
                  onChange={handleChange}
                >
                  <option value="">No branch assigned</option>

                  {branches
                    .filter(branch =>
                      branch.isActive ||
                      Number(branch.branchId) ===
                        Number(formData.branchId)
                    )
                    .map(branch => (
                      <option
                        key={branch.branchId}
                        value={branch.branchId}
                      >
                        {branch.branchName}
                        {!branch.isActive ? ' (Inactive)' : ''}
                      </option>
                    ))}
                </select>
              </div>

              {/* Approval limit */}
              <div className="employee-form-group">
                <label htmlFor="approvalLimit">
                  Approval Limit (RWF)
                </label>

                <input
                  id="approvalLimit"
                  name="approvalLimit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.approvalLimit}
                  onChange={handleChange}
                  placeholder="Enter approval limit"
                />
              </div>

              {/* Employee active status */}
              <div className="employee-form-group employee-status-group">
                <label htmlFor="isActive">
                  <input
                    id="isActive"
                    name="isActive"
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={handleChange}
                  />

                  Active Employee
                </label>
              </div>

            </div>

            {/* Form buttons */}
            <div className="employee-form-buttons">
              <button
                type="submit"
                className="save-employee-button"
              >
                {editingId !== null
                  ? 'Update Employee'
                  : 'Save Employee'}
              </button>

              <button
                type="button"
                className="cancel-employee-button"
                onClick={closeForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Employees table */}
      <div className="employees-table-container">
        <table className="employees-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Branch</th>
              <th>Approval Limit</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="employee-empty">
                  Loading employees...
                </td>
              </tr>
            ) : filteredEmployees.length > 0 ? (
              filteredEmployees.map(employee => {
                const roleName = roles.find(
                  role => role.roleId === employee.roleId
                )?.roleName || 'Unknown'

                const branchName = branches.find(
                  branch =>
                    Number(branch.branchId) ===
                    Number(employee.branchId)
                )?.branchName || 'Not assigned'

                return (
                  <tr key={employee.userId}>
                    <td>{employee.userName}</td>
                    <td>{employee.email}</td>
                    <td>{roleName}</td>
                    <td>{branchName}</td>

                    <td>
                      {employee.approvalLimit == null
                        ? '-'
                        : `${Number(
                            employee.approvalLimit
                          ).toLocaleString()} RWF`}
                    </td>

                    <td>
                      <span
                        className={
                          employee.isActive
                            ? 'employee-status active'
                            : 'employee-status inactive'
                        }
                      >
                        {employee.isActive
                          ? 'Active'
                          : 'Inactive'}
                      </span>
                    </td>

                    {/* Employee actions */}
                    <td className="employee-actions">
                      <button
                        type="button"
                        className="view-employee-button"
                        onClick={() => handleView(employee)}
                      >
                        View
                      </button>

                      <button
                        type="button"
                        className="edit-employee-button"
                        onClick={() => handleEdit(employee)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="delete-employee-button"
                        onClick={() => handleDelete(employee)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan="7" className="employee-empty">
                  No employees found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

            {/* Employee details panel */}
      {selectedEmployee && (
        <div className="employee-details-container">
          <div className="employee-details-header">
            <h2>Employee Details</h2>

            <button
              type="button"
              className="close-employee-details"
              onClick={() => setSelectedEmployee(null)}
            >
              Close
            </button>
          </div>

          <div className="employee-details-grid">
            <p>
              <strong>Username:</strong>{' '}
              {selectedEmployee.userName}
            </p>

            <p>
              <strong>Email:</strong>{' '}
              {selectedEmployee.email}
            </p>

            <p>
              <strong>Role:</strong>{' '}
              {roles.find(role =>
                role.roleId === selectedEmployee.roleId
              )?.roleName}
            </p>

            <p>
              <strong>Branch:</strong>{' '}
              {branches.find(branch =>
                Number(branch.branchId) ===
                Number(selectedEmployee.branchId)
              )?.branchName || 'Not assigned'}
            </p>

            <p>
              <strong>Approval Limit:</strong>{' '}
              {selectedEmployee.approvalLimit == null
                ? 'Not set'
                : `${Number(
                    selectedEmployee.approvalLimit
                  ).toLocaleString()} RWF`}
            </p>

            <p>
              <strong>Status:</strong>{' '}
              {selectedEmployee.isActive
                ? 'Active'
                : 'Inactive'}
            </p>
          </div>
        </div>
      )}

    </div>
  )
}

export default Employees