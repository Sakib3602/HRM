import { useEffect, useState } from "react";
import { EmptyState, JobTag, Loading } from '../../Common/ui';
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
  { label: "Job reports", value: "jobReport" },
  { label: "Incidents", value: "incident" },
];

const TYPE_BADGE: Record<RecordType, string> = {
  checklist: "bg-ok-soft text-ok",
  jobReport: "",
  incident: "bg-bad-soft text-bad",
};

const TYPE_LABEL: Record<RecordType, string> = {
  checklist: "Checklist",
  jobReport: "Job report",
  incident: "Incident",
};

const CHECK_LABELS: [string, string][] = [
  ["ppeChecked", "PPE"],
  ["vehicleChecked", "vehicle"],
  ["toolsChecked", "tools"],
  ["workAreaSafe", "work area"],
  ["firstAidAvailable", "first aid kit"],
];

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
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Employee records</h1>
        <p className="text-ink-2 text-sm">
          Daily checklists, job reports and incidents, newest first
        </p>
      </div>

      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-end">
        <div className="sm:w-80">
          <label className="label">Employee</label>
          <select
            value={employeeId}
            onChange={(e) => handleEmployeeChange(e.target.value)}
            className="field sm:w-72"
          >
            <option value="">All employees</option>
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name}, {emp.department}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 flex-wrap">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => handleTypeChange(f.value)}
              className={`h-10 px-3 transition-colors ${
                typeFilter === f.value ? "bg-raised font-medium text-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              {f.label}
              {f.value !== "all" && counts[f.value] > 0 && (
                <span className="ml-2 font-mono text-xs text-ink-3">{counts[f.value]}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Records feed */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-medium text-ink">
            {selectedEmployee ? `${selectedEmployee.name}'s records` : "Latest from all employees"}
          </h2>
          {!loading && <span className="text-xs text-ink-3">Page {page} of {totalPages}</span>}
        </div>

        {error && (
          <div className="mb-4 bg-bad-soft text-bad text-sm px-4 py-2">{error}</div>
        )}

        {loading ? (
          <Loading />
        ) : records.length === 0 ? (
          <EmptyState title="No records found" hint="Try another employee or record type" />
        ) : (
          <div className="divide-y divide-line">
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
              className="btn btn-secondary"
            >
              Previous
            </button>
            <span className="text-sm text-ink-2">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="btn btn-secondary"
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
  const { type, summary, status, date, employee, meta } = record;

  const missing = type === "checklist" ? CHECK_LABELS.filter(([key]) => !meta.items?.[key]).map(([, label]) => label) : [];

  return (
    <div className="py-4 flex flex-col sm:flex-row sm:items-start gap-3">
      <div className="w-28 shrink-0">
        <span className={`badge ${TYPE_BADGE[type]}`}>
          {TYPE_LABEL[type]}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-ink">
            {type === "incident" ? `${meta.severity} severity` : type === "checklist" ? "Daily checklist" : meta.customerName}
          </p>
          {meta.jobNumber && <JobTag>{meta.jobNumber}</JobTag>}
          {status && (
            <span className="text-xs text-ink-3 capitalize">
              {status}
            </span>
          )}
        </div>

        {showEmployee && (
          <p className="text-xs text-ink-2 mt-0.5">
            {employee.name}
            {employee.department ? ` · ${employee.department}` : ""}
          </p>
        )}

        <p className="mt-1 text-ink-2 line-clamp-2">{summary}</p>

        {type === "checklist" && meta?.items && (
          <p className="mt-1 text-[13px] text-ink-3">
            {missing.length === 0 ? "All 5 checks done" : `Not checked: ${missing.join(", ")}`}
          </p>
        )}

        {type === "jobReport" && (
          <p className="text-xs text-ink-3 mt-1">
            {meta.siteAddress} · {meta.startTime}–{meta.finishTime}
          </p>
        )}

        {type === "incident" && (
          <p className="text-xs text-ink-3 mt-1">
            {meta.location}
          </p>
        )}
      </div>

      <div className="text-xs text-ink-3 sm:text-right shrink-0">
        {new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        <br />
        {new Date(date).toLocaleTimeString('en-GB', { hour: "2-digit", minute: "2-digit" })}
      </div>
    </div>
  );
}