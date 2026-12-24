import { useContext, useEffect, useState } from "react";
import { EmptyState, Loading } from '../../Common/ui';
import useAxiosEmployee from "../../URI/useAxiosEmployee";
import { AuthContext } from "../../Common/AUTH/AuthProvider";


type Severity = "Low" | "Medium" | "High" | "Critical";

interface IncidentReport {
  _id: string;
  severity: Severity;
  location: string;
  whatHappened: string;
  immediateActionTaken?: string;
  status: "open" | "resolved";
  createdAt: string;
}

const emptyForm = {
  severity: "Low" as Severity,
  location: "",
  whatHappened: "",
  immediateActionTaken: "",
};

export default function IncidentReportPage() {


  const { user } = useContext(AuthContext)!;
  
  const api = useAxiosEmployee(); 
  const [form, setForm] = useState(emptyForm);
  const [reports, setReports] = useState<IncidentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadReports = async () => {
    const res = await api.get("/incident-reports/my");
    setReports(res.data);
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await loadReports();
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.location || !form.whatHappened) {
      setError("Location and what happened are required");
      return;
    }

    try {
      setSubmitting(true);
      await api.post("/incident-reports", form);
      setForm(emptyForm);
      await loadReports();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to submit incident report");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Incident report</h1>
        <p className="text-ink-2 text-sm">Tell HR about an accident, damage or a near miss</p>
      </div>

      <div className="card p-6">
        <h2 className="font-medium text-ink mb-4">What happened</h2>

        {error && (
          <div className="mb-4 bg-bad-soft text-bad text-sm px-4 py-2">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Reporter</label>
            <input
              type="text"
              value={user?.name || ""}
              readOnly
              className="field"
            />
          </div>

          <div>
            <label className="label">Severity</label>
            <select
              name="severity"
              value={form.severity}
              onChange={handleChange}
              className="field"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="label">Location</label>
            <input
              type="text"
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="e.g. Banani, 3rd floor"
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">What happened</label>
            <textarea
              name="whatHappened"
              value={form.whatHappened}
              onChange={handleChange}
              rows={3}
              placeholder="e.g. Ladder slipped on wet tiles, no injury"
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Immediate action taken</label>
            <textarea
              name="immediateActionTaken"
              value={form.immediateActionTaken}
              onChange={handleChange}
              rows={2}
              className="field"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
            >
              {submitting ? "Submitting" : "Submit incident report"}
            </button>
          </div>
        </form>
      </div>

      <div className="card overflow-hidden">
        <h2 className="font-medium text-ink border-b border-line px-6 py-4">Your incident reports</h2>

        {loading ? (
          <Loading />
        ) : reports.length === 0 ? (
          <EmptyState title="No incidents reported" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Severity</th>
                  <th>Location</th>
                  <th>Description</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id} className="border-b last:border-0">
                    <td>{new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td>
                      <span className={`badge ${r.severity === 'High' || r.severity === 'Critical' ? 'bg-bad-soft text-bad' : ''}`}>{r.severity}</span>
                    </td>
                    <td>{r.location}</td>
                    <td className="max-w-xs truncate">{r.whatHappened}</td>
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