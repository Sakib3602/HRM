import { useEffect, useState } from "react";
import useAxiosHr from "../../URI/useAxiosHr";


type RecordType = "checklist" | "jobReport" | "incident";

interface UnifiedRecord {
  type: RecordType;
  id: string;
  employee: { id: string; name: string; email?: string; department?: string };
  date: string;
  title: string;
  summary: string;
  status: string;
  meta: Record<string, any>;
}

interface EmployeeOption {
  _id: string;
  name: string;
  email: string;
  department: string;
  role: string;
}

const TYPE_FILTERS: { label: string; value: "all" | RecordType }[] = [
  { label: "All", value: "all" },
  { label: "Checklists", value: "checklist" },
  { label: "Job Reports", value: "jobReport" },
  { label: "Incidents", value: "incident" },
];

const TYPE_BADGE: Record<RecordType, string> = {
  checklist: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  jobReport: "bg-orange-50 text-orange-700 border border-orange-200",
  incident: "bg-red-50 text-red-700 border border-red-200",
};

const TYPE_LABEL: Record<RecordType, string> = {
  checklist: "Checklist",
  jobReport: "Job Report",
  incident: "Incident",
};

const STATUS_BADGE: Record<string, string> = {
  submitted: "bg-slate-100 text-slate-600",
  reviewed: "bg-blue-50 text-blue-700",
  open: "bg-red-50 text-red-700",
  resolved: "bg-emerald-50 text-emerald-700",
};

const PAGE_SIZE = 15;

export default function EmployeeRecordsPage() {
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | RecordType>("all");
  const [page, setPage] = useState(1);

  const [records, setRecords] = useState<UnifiedRecord[]>([]);
  const [counts, setCounts] = useState({ checklist: 0, jobReport: 0, incident: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const api = useAxiosHr(); 

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/users/allUsers");
        setEmployees(res.data.users || []);
      } catch (err) {
        console.error(err);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError("");
        const res = await api.get("/employee-records", {
          params: {
            employeeId: employeeId || undefined,
            type: typeFilter,
            page,
            limit: PAGE_SIZE,
          },
        });
        setRecords(res.data.records);
        setCounts(res.data.counts);
        setTotalPages(res.data.pagination.totalPages);
      } catch (err: any) {
        setError(err?.response?.data?.message || "Failed to load employee records");
      } finally {
        setLoading(false);
      }
    })();
  }, [employeeId, typeFilter, page]);

  const handleEmployeeChange = (val: string) => {
    setEmployeeId(val);
    setPage(1);
  };

  const handleTypeChange = (val: "all" | RecordType) => {
    setTypeFilter(val);
    setPage(1);
  };

  const selectedEmployee = employees.find((e) => e._id === employeeId);

  return (
    <div>
      <div className="mb-6 mt-5">
        <h1 className="text-2xl font-bold text-gray-900">Employee Records</h1>
        <p className="text-gray-500 text-sm">
          Daily checklists, job reports and incident reports — all in one place
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-emerald-400">
          <p className="text-xs uppercase tracking-wide text-gray-500">Checklists</p>
          <p className="text-2xl font-bold text-gray-900">{counts.checklist}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-orange-400">
          <p className="text-xs uppercase tracking-wide text-gray-500">Job Reports</p>
          <p className="text-2xl font-bold text-gray-900">{counts.jobReport}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-red-400">
          <p className="text-xs uppercase tracking-wide text-gray-500">Incidents</p>
          <p className="text-2xl font-bold text-gray-900">{counts.incident}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 mb-6 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-500 mb-1">Employee</label>
          <select
            value={employeeId}
            onChange={(e) => handleEmployeeChange(e.target.value)}
            className="w-full sm:w-72 rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="">All employees (latest overall)</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} — {emp.department}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 flex-wrap">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => handleTypeChange(f.value)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${
                typeFilter === f.value
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Records feed */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">
            {selectedEmployee ? `${selectedEmployee.name}'s records` : "Latest activity — all employees"}
          </h2>
          {!loading && <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>}
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 text-red-600 text-sm px-4 py-2">{error}</div>
        )}

        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : records.length === 0 ? (
          <p className="text-sm text-gray-500">No records found.</p>
        ) : (
          <div className="divide-y">
            {records.map((r) => (
              <RecordRow key={`${r.type}-${r.id}`} record={r} showEmployee={!selectedEmployee} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between mt-5 pt-4 border-t">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="px-3 py-1.5 rounded-lg text-sm border border-gray-200 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-gray-500">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="px-3 py-1.5 rounded-lg text-sm border border-gray-200 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RecordRow({ record, showEmployee }: { record: UnifiedRecord; showEmployee: boolean }) {
  const { type, title, summary, status, date, employee, meta } = record;

  return (
    <div className="py-4 flex flex-col sm:flex-row sm:items-start gap-3">
      <div className="w-28 shrink-0">
        <span className={`inline-block text-xs font-medium px-2 py-1 rounded-full ${TYPE_BADGE[type]}`}>
          {TYPE_LABEL[type]}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-gray-900">{title}</p>
          {status && (
            <span
              className={`text-xs px-2 py-0.5 rounded-full capitalize ${
                STATUS_BADGE[status] || "bg-gray-100 text-gray-600"
              }`}
            >
              {status}
            </span>
          )}
        </div>

        {showEmployee && (
          <p className="text-xs text-gray-500 mt-0.5">
            {employee.name}
            {employee.department ? ` · ${employee.department}` : ""}
          </p>
        )}

        <p className="text-sm text-gray-600 mt-1 line-clamp-2">{summary}</p>

        {type === "checklist" && meta?.items && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {Object.entries(meta.items).map(([key, val]) => (
              <span
                key={key}
                className={`text-[11px] px-2 py-0.5 rounded-full ${
                  val ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-400"
                }`}
              >
                {key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
              </span>
            ))}
          </div>
        )}

        {type === "jobReport" && (
          <p className="text-xs text-gray-400 mt-1">
            {meta.customerName} · {meta.startTime}–{meta.finishTime}
          </p>
        )}

        {type === "incident" && (
          <p className="text-xs text-gray-400 mt-1">
            Severity: {meta.severity} · Location: {meta.location}
          </p>
        )}
      </div>

      <div className="text-xs text-gray-400 sm:text-right shrink-0">
        {new Date(date).toLocaleDateString()}
        <br />
        {new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </div>
    </div>
  );
}