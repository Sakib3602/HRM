import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FiUserPlus,
  FiTrash2,
  FiEye,
  FiEyeOff,
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";
import { useAlert } from "../../Common/Alert/useAlert";
import useAxiosHr from "../../URI/useAxiosHr";
import Alert from "../../Common/Alert/Alert";

interface UserFormValues {
  name: string;
  email: string;
  password: string;
  department: string;
  manager?: string;
  vehicle?: string;
  phone?: string;
}
interface OfficeUser {
  _id: string;
  name: string;
  email: string;
  department: string;
  manager?: string;
  phone?: string;
  role: "employee" | "hr";
  isActive: boolean;
}
interface UsersResponse {
  users: OfficeUser[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

const LIMIT = 10;

const HrManageEmployee: React.FC = () => {
  const axiosHr = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | "all">("active");
  const [page, setPage] = useState(1);

  // search debounce — টাইপ থামানোর 400ms পর query চলবে
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserFormValues>();

  const { data, isLoading, isFetching } = useQuery<UsersResponse>({
    queryKey: ["office-users", page, search, status],
    queryFn: async () => {
      const res = await axiosHr.get("/users", {
        params: { page, limit: LIMIT, search, status },
      });
      return res.data;
    },
  });

  const users = data?.users ?? [];
  const pagination = data?.pagination ?? { total: 0, page: 1, limit: LIMIT, totalPages: 1 };

  const createMutation = useMutation({
    mutationFn: async (formData: UserFormValues) => {
      const res = await axiosHr.post("/users", formData);
      return res.data;
    },
    onSuccess: () => {
      showAlert({
        type: "success",
        title: "User added",
        message: "New office user has been created successfully.",
        duration: 3,
      });
      reset();
      queryClient.invalidateQueries({ queryKey: ["office-users"] });
    },
    onError: (err: unknown) => {
      const apiMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showAlert({
        type: "error",
        title: "Failed to add user",
        message: apiMessage || "Something went wrong.",
        duration: 4,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      setDeletingId(id);
      await axiosHr.delete(`/users/${id}`);
    },
    onSuccess: () => {
      showAlert({
        type: "success",
        title: "User removed",
        message: "Office user has been removed.",
        duration: 3,
      });
      queryClient.invalidateQueries({ queryKey: ["office-users"] });
    },
    onError: (err: unknown) => {
      const apiMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showAlert({
        type: "error",
        title: "Failed to remove",
        message: apiMessage || "Something went wrong.",
        duration: 4,
      });
    },
    onSettled: () => setDeletingId(null),
  });

  const onSubmit = (formData: UserFormValues) => {
    createMutation.mutate(formData);
  };

  const totalUsers = pagination.total;
  const employeeCount = users.filter((u) => u.role === "employee").length;
  const hrCount = users.filter((u) => u.role === "hr").length;
  const departmentCount = new Set(users.map((u) => u.department)).size;

  const snapshot = [
    { label: "Users in this view", value: totalUsers },
    { label: "Employees on this page", value: employeeCount },
    { label: "HR admins on this page", value: hrCount },
    { label: "Departments on this page", value: departmentCount },
  ];

  return (
    <div className="space-y-6">
      {alert && (
        <Alert
          type={alert.type}
          title={alert.title}
          message={alert.message}
          duration={alert.duration}
          onClose={hideAlert}
        />
      )}

      {/* Main Page Heading */}
      <div className="">
        <h1 className="page-title">Manage employees</h1>
        <p className="mt-1 text-ink-2">Add new members and manage your office users</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card p-6">
          <h2 className="text-base font-medium text-ink mb-5">
            Add a new office user
          </h2>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            noValidate
          >
            <div>
              <label className="label">
                Full name
              </label>
              <input
                type="text"
                placeholder="e.g. David Miller"
                className="field"
                {...register("name", { required: "Name is required" })}
              />
              {errors.name && (
                <p className="field-error">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="label">
                Work email
              </label>
              <input
                type="email"
                placeholder="david@company.com"
                className="field"
                {...register("email", {
                  required: "Email is required",
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: "Enter a valid email",
                  },
                })}
              />
              {errors.email && (
                <p className="field-error">{errors.email.message}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="label">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Set a login password"
                  className="field pr-10"
                  {...register("password", {
                    required: "Password is required",
                    minLength: {
                      value: 6,
                      message: "Password must be at least 6 characters",
                    },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-2 transition-colors"
                >
                  {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
              {errors.password && (
                <p className="field-error">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="label">
                Phone number
              </label>
              <input
                type="tel"
                placeholder="e.g. 01712345678"
                className="field"
                {...register("phone")}
              />
            </div>

            <div>
              <label className="label">
                Department
              </label>
              <input
                type="text"
                placeholder="e.g. Engineering"
                className="field"
                {...register("department", { required: "Department is required" })}
              />
              {errors.department && (
                <p className="field-error">{errors.department.message}</p>
              )}
            </div>

            <div>
              <label className="label">
                Reporting manager
              </label>
              <input
                type="text"
                placeholder="e.g. Peter Wilson"
                className="field"
                {...register("manager")}
              />
            </div>

            <div>
              <label className="label">
                Vehicle (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Ford Transit AB12 CDE"
                className="field"
                {...register("vehicle")}
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="btn btn-primary"
              >
                <FiUserPlus size={16} />
                {createMutation.isPending ? "Adding" : "Add user"}
              </button>
            </div>
          </form>
        </div>

        <div className="card self-start p-6">
          <h2 className="text-base font-medium text-ink">Company snapshot</h2>
          <dl className="mt-4 divide-y divide-line">
            {snapshot.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between py-3 last:pb-0">
                <dt className="text-ink-2">{item.label}</dt>
                <dd className="font-mono text-xl text-ink tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-line px-6 py-4">
          <h2 className="text-base font-medium text-ink">All office users</h2>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" size={15} />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search"
                className="field pl-9 sm:w-64"
              />
            </div>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as "active" | "inactive" | "all");
                setPage(1);
              }}
              className="field sm:w-32"
            >
              <option value="active">Active</option>
              <option value="inactive">Removed</option>
              <option value="all">All</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-ink-3 text-sm">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="py-10 text-center text-ink-3 text-sm">No users found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Department</th>
                    <th>Manager</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id} className="border-b border-line last:border-0">
                      <td className="font-medium whitespace-nowrap text-ink">{u.name}</td>
                      <td className="text-ink-2">{u.email}</td>
                      <td className="text-ink-2">{u.phone || "—"}</td>
                      <td className="text-ink-2">{u.department}</td>
                      <td className="text-ink-2">{u.manager || "—"}</td>
                      <td>
                        <span className="badge">
                          {u.role === "hr" ? "HR admin" : "Employee"}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${u.isActive ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>
                          {u.isActive ? "Active" : "Removed"}
                        </span>
                      </td>
                      <td>
                        {u.isActive && (
                          <button
                            onClick={() => deleteMutation.mutate(u._id)}
                            disabled={deletingId === u._id}
                            className="btn btn-sm btn-danger"
                          >
                            <FiTrash2 size={13} />
                            {deletingId === u._id ? "Removing" : "Remove"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-line px-6 py-4">
              <p className="text-xs text-ink-2">
                Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
                {isFetching && <span className="ml-2 text-ink-3">Updating</span>}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={pagination.page <= 1}
                  className="btn btn-sm btn-secondary"
                >
                  <FiChevronLeft size={13} /> Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, pagination.totalPages))}
                  disabled={pagination.page >= pagination.totalPages}
                  className="flex items-center gap-1 text-xs font-medium text-ink-2 border border-line hover:bg-raised disabled:opacity-40 disabled:cursor-not-allowed px-3 py-1.5 transition-colors"
                >
                  Next <FiChevronRight size={13} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default HrManageEmployee;