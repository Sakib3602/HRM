import { useEffect, useState } from "react";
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
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Job Report</h1>
        <p className="text-gray-500 text-sm">Log completed work</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h2 className="font-semibold text-gray-900 mb-4">Daily Job Report</h2>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 text-red-600 text-sm px-4 py-2">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job Number</label>
            <input
              type="text"
              value={jobNumber || ""}
              placeholder={jobNumberNote ? "Submit today's checklist first" : "Job number"}
              readOnly
              className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-gray-600"
            />
            {jobNumberNote && (
              <p className="text-xs text-red-500 mt-1">{jobNumberNote}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Customer / Company</label>
            <input
              type="text"
              name="customerName"
              value={form.customerName}
              onChange={handleChange}
              placeholder="Customer name"
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
            <input
              type="time"
              name="startTime"
              value={form.startTime}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Finish Time</label>
            <input
              type="time"
              name="finishTime"
              value={form.finishTime}
              onChange={handleChange}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Site address</label>
            <textarea
              name="siteAddress"
              value={form.siteAddress}
              onChange={handleChange}
              rows={2}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Work completed</label>
            <textarea
              name="workCompleted"
              value={form.workCompleted}
              onChange={handleChange}
              rows={3}
              placeholder="Describe the work carried out..."
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Equipment used</label>
            <textarea
              name="equipmentUsed"
              value={form.equipmentUsed}
              onChange={handleChange}
              rows={2}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Issues / recommendations</label>
            <textarea
              name="issuesRecommendations"
              value={form.issuesRecommendations}
              onChange={handleChange}
              rows={2}
              className="w-full rounded-lg border border-gray-200 px-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting || !jobNumber}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-medium px-5 py-2 rounded-lg"
            >
              {submitting ? "Submitting..." : "Submit report"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Your job reports</h2>

        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : reports.length === 0 ? (
          <p className="text-sm text-gray-500">No job reports submitted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500 border-b">
                  <th className="py-2 pr-4">Job #</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Summary</th>
                  <th className="py-2 pr-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r._id} className="border-b last:border-0">
                    <td className="py-2 pr-4 text-orange-600 font-medium">{r.jobNumber}</td>
                    <td className="py-2 pr-4">{r.customerName}</td>
                    <td className="py-2 pr-4">
                      {r.startTime}–{r.finishTime}
                    </td>
                    <td className="py-2 pr-4 max-w-xs truncate">{r.workCompleted}</td>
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