import { useEffect, useState } from "react";
import { EmptyState, JobTag, Loading } from '../../Common/ui';
import { Link } from "react-router-dom";
import useAxiosEmployee from "../../URI/useAxiosEmployee";


interface JobReport {
  _id: string;
  jobNumber: string;
  customerName: string;
  startTime: string;
  finishTime: string;
  siteAddress: string;
  workCompleted: string;
  equipmentUsed?: string;
  issuesRecommendations?: string;
  status: "submitted" | "reviewed";
  createdAt: string;
}

const emptyForm = {
  customerName: "",
  startTime: "",
  finishTime: "",
  siteAddress: "",
  workCompleted: "",
  equipmentUsed: "",
  issuesRecommendations: "",
};

export default function JobReportPage() {
  const [jobNumber, setJobNumber] = useState<string | null>(null);
  const [jobNumberNote, setJobNumberNote] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [reports, setReports] = useState<JobReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const api = useAxiosEmployee(); 

  const loadReports = async () => {
    const res = await api.get("/job-reports/my");
    setReports(res.data);
  };


  const loadNextJobNumber = async () => {
    const res = await api.get("/job-reports/next-number");
    setJobNumber(res.data.jobNumber);
    setJobNumberNote(res.data.jobNumber ? "" : res.data.message || "");
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await Promise.all([loadReports(), loadNextJobNumber()]);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!jobNumber) {
      setError(jobNumberNote || "Please submit today's Daily Checklist first to get a job number.");
      return;
    }

    if (!form.customerName || !form.startTime || !form.finishTime || !form.siteAddress || !form.workCompleted) {
      setError("Customer, start/finish time, site address and work completed are required");
      return;
    }

    try {
      setSubmitting(true);
      await api.post("/job-reports", form);
      setForm(emptyForm);
      await Promise.all([loadReports(), loadNextJobNumber()]); // পরের রিপোর্টের জন্য নতুন job number নিয়ে আসা
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to submit report");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Job report</h1>
        <p className="text-ink-2 text-sm">One report per job, linked to today's checklist</p>
      </div>

      <div className="card p-6">
        <h2 className="font-medium text-ink mb-4">Work done today</h2>

        {error && (
          <div className="mb-4 bg-bad-soft text-bad text-sm px-4 py-2">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Job number</label>
            <input
              type="text"
              value={jobNumber || ""}
              placeholder={jobNumberNote ? "Submit today's checklist first" : "Job number"}
              readOnly
              className="field"
            />
            {jobNumberNote && (
              <p className="mt-1 text-xs text-ink-2">
                {jobNumberNote}{" "}
                <Link to="/dashboard/employee/checklist" className="font-medium text-accent-ink underline underline-offset-2">
                  Open checklist
                </Link>
              </p>
            )}
          </div>

          <div>
            <label className="label">Customer or company</label>
            <input
              type="text"
              name="customerName"
              value={form.customerName}
              onChange={handleChange}
              placeholder="e.g. Square Hospital"
              className="field"
            />
          </div>

          <div>
            <label className="label">Start time</label>
            <input
              type="time"
              name="startTime"
              value={form.startTime}
              onChange={handleChange}
              className="field"
            />
          </div>

          <div>
            <label className="label">Finish time</label>
            <input
              type="time"
              name="finishTime"
              value={form.finishTime}
              onChange={handleChange}
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Site address</label>
            <textarea
              name="siteAddress"
              value={form.siteAddress}
              onChange={handleChange}
              rows={2}
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Work completed</label>
            <textarea
              name="workCompleted"
              value={form.workCompleted}
              onChange={handleChange}
              rows={3}
              placeholder="e.g. Replaced outdoor unit fan motor"
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Equipment used</label>
            <textarea
              name="equipmentUsed"
              value={form.equipmentUsed}
              onChange={handleChange}
              rows={2}
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Issues or recommendations</label>
            <textarea
              name="issuesRecommendations"
              value={form.issuesRecommendations}
              onChange={handleChange}
              rows={2}
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting || !jobNumber}
              className="btn btn-primary"
            >
              {submitting ? "Submitting" : "Submit report"}
            </button>
          </div>
        </form>
      </div>

      <div className="card overflow-hidden">
        <h2 className="font-medium text-ink border-b border-line px-6 py-4">Your job reports</h2>

        {loading ? (
          <Loading />
        ) : reports.length === 0 ? (
          <EmptyState title="No job reports yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Job number</th>
                  <th>Customer</th>
                  <th>Time</th>
                  <th>Summary</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id} className="border-b last:border-0">
                    <td><JobTag>{r.jobNumber}</JobTag></td>
                    <td>{r.customerName}</td>
                    <td>
                      {r.startTime}–{r.finishTime}
                    </td>
                    <td className="max-w-xs truncate">{r.workCompleted}</td>
                    <td className="capitalize">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}