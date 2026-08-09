import { useContext, useEffect, useState } from "react";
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
  console.log(user?.name); 
  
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
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Incident Report</h1>
        <p className="text-gray-500 text-sm">Report a workplace incident</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h2 className="font-semibold text-gray-900 mb-4">Incident Report</h2>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 text-red-600 text-sm px-4 py-2">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reporter</label>
            <input
              type="text"
              value={user?.name || ""}
              readOnly
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-gray-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
            <select
              name="severity"
              value={form.severity}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
            <input
              type="text"
              name="location"
              value={form.location}
              onChange={handleChange}
              placeholder="Meeting room, site, reception..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">What happened</label>
            <textarea
              name="whatHappened"
              value={form.whatHappened}
              onChange={handleChange}
              rows={3}
              placeholder="Describe exactly what happened..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Immediate action taken</label>
            <textarea
              name="immediateActionTaken"
              value={form.immediateActionTaken}
              onChange={handleChange}
              rows={2}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white font-medium px-5 py-2 rounded-lg"
            >
              {submitting ? "Submitting..." : "Submit incident report"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Your incident reports</h2>

        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : reports.length === 0 ? (
          <p className="text-sm text-gray-500">No incidents reported.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500 border-b">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Severity</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Description</th>
                  <th className="py-2 pr-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id} className="border-b last:border-0">
                    <td className="py-2 pr-4">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-4">{r.severity}</td>
                    <td className="py-2 pr-4">{r.location}</td>
                    <td className="py-2 pr-4 max-w-xs truncate">{r.whatHappened}</td>
                    <td className="py-2 pr-4 capitalize">{r.status}</td>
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