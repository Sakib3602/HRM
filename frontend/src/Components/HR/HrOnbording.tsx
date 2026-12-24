import { useMemo, useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
      FiSearch,
  
  FiEdit3,
  FiPlus,
  FiMinus,
  FiX
} from "react-icons/fi";
import { Avatar, EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from "../../URI/useAxiosHr";
import { useAlert } from "../../Common/Alert/useAlert";
import Alert from "../../Common/Alert/Alert";

interface OnboardingNote {
  percent: number;
  note: string;
  strengths?: string;
  weaknesses?: string;
  createdAt?: string;
}

interface OnboardingUser {
  _id: string;
  name: string;
  email: string;
  department?: string;
  manager?: string;
  phone?: string;
  role: "employee" | "hr";
  employmentStatus: "onboarding" | "permanent" | "removed";
  isActive: boolean;
  onboarding: {
    percent: number;
    completedAt?: string | null;
    notes?: OnboardingNote[];
  };
}

interface OnboardingResponse {
  users: OnboardingUser[];
}

const HrOnbording = () => {
  const axiosHr = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();
  
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  
  // পপ-আপ (Modal) স্টেট
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  const [updateDrafts, setUpdateDrafts] = useState<Record<string, {
    percent: string;
    note: string;
    strengths: string;
    weaknesses: string;
  }>>({});

  // Search Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, error, refetch } = useQuery<OnboardingResponse>({
    queryKey: ["hr-onboarding-users", search],
    queryFn: async () => {
      const res = await axiosHr.get("/users/onboarding", {
        params: search ? { search } : undefined,
      });
      return res.data;
    },
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const users = data?.users ?? [];

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      userId: string;
      percent: number;
      note: string;
      strengths: string;
      weaknesses: string;
    }) => {
      const res = await axiosHr.patch(`/users/${payload.userId}/onboarding`, {
        percent: payload.percent,
        note: payload.note,
        strengths: payload.strengths,
        weaknesses: payload.weaknesses,
      });
      return res.data;
    },
    onSuccess: async (_, variables) => {
      showAlert({
        type: "success",
        title: "Progress updated",
        message: "Employee onboarding progress has been saved.",
        duration: 3,
      });
      setUpdateDrafts((current) => {
        const next = { ...current };
        delete next[variables.userId];
        return next;
      });
      setEditingUserId(null); // আপডেট শেষে পপ-আপ বন্ধ
      await queryClient.invalidateQueries({ queryKey: ["hr-onboarding-users"] });
    },
    onError: (err: unknown) => {
      const apiMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showAlert({
        type: "error",
        title: "Update failed",
        message: apiMessage || "Could not update onboarding progress.",
        duration: 4,
      });
    },
  });

  const stats = useMemo(() => {
    const activeCount = users.length;
    const averageProgress = activeCount
      ? Math.round(users.reduce((sum, user) => sum + (user.onboarding.percent || 0), 0) / activeCount)
      : 0;
    return { activeCount, averageProgress };
  }, [users]);

  // পপ-আপ খোলার সময় আগের ডাটা সেট করা
  const openModal = (user: OnboardingUser) => {
    setUpdateDrafts(prev => ({
      ...prev,
      [user._id]: {
        percent: user.onboarding.percent.toString() || "0",
        note: "",
        strengths: "",
        weaknesses: ""
      }
    }));
    setEditingUserId(user._id);
  };

  const getDraft = (userId: string) => {
    return updateDrafts[userId] ?? {
      percent: "0",
      note: "",
      strengths: "",
      weaknesses: "",
    };
  };

  const setDraftField = (userId: string, field: "percent" | "note" | "strengths" | "weaknesses", value: string) => {
    setUpdateDrafts((current) => ({
      ...current,
      [userId]: {
        ...getDraft(userId),
        [field]: value,
      },
    }));
  };

  // + এবং - দিয়ে প্রোগ্রেস কন্ট্রোল
  const adjustPercent = (userId: string, amount: number) => {
    const currentPercent = parseInt(getDraft(userId).percent) || 0;
    const newPercent = Math.max(0, Math.min(100, currentPercent + amount));
    setDraftField(userId, "percent", newPercent.toString());
  };

  const handleUpdateSubmit = (userId: string) => {
    const draft = getDraft(userId);
    const percent = Number(draft.percent);

    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      showAlert({
        type: "error",
        title: "Invalid progress",
        message: "Please enter a valid percentage between 0 and 100.",
        duration: 4,
      });
      return;
    }

    if (!draft.note.trim()) {
      showAlert({
        type: "error",
        title: "Note required",
        message: "Every progress update needs a note.",
        duration: 4,
      });
      return;
    }

    updateMutation.mutate({
      userId,
      percent,
      note: draft.note.trim(),
      strengths: draft.strengths.trim(),
      weaknesses: draft.weaknesses.trim(),
    });
  };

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

      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="page-title">Onboarding</h1>
          <p className="mt-1 text-ink-2">New employees become permanent when they reach 100%</p>
        </div>
        <dl className="flex gap-8">
          <Figure label="In onboarding" value={stats.activeCount} />
          <Figure label="Average progress" value={`${stats.averageProgress}%`} />
        </dl>
      </div>

      <div>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
          <div>
            <h3 className="text-base font-medium text-ink">Current list</h3>
          </div>

          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:items-center">
            <div className="relative md:w-80">
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search"
                className="field pl-10"
              />
            </div>
            <button
              onClick={() => refetch()}
              className="btn btn-secondary"
            >
              {isFetching ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="card"><Loading label="Loading onboarding" /></div>
        ) : error ? (
          <div className="card"><EmptyState title="Could not load onboarding" hint="Check your connection, then press Refresh" /></div>
        ) : users.length === 0 ? (
          <div className="card"><EmptyState title="No one is in onboarding" hint="Employees you add in Manage employees start here at 0%" /></div>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {users.map((user) => {
              const notes = user.onboarding.notes ?? [];
              const latestNote = notes[notes.length - 1];
              const percent = Math.max(0, Math.min(100, user.onboarding.percent || 0));
              const isCompleted = percent >= 100;

              return (
                <article key={user._id} className="card flex flex-col p-6">
                  <div className="flex items-start gap-3">
                    <Avatar name={user.name} />
                    <div className="min-w-0 flex-1">
                      <h4 className="font-medium text-ink">{user.name}</h4>
                      <p className="truncate text-ink-2">
                        {user.department || "No department"} · {user.email}
                      </p>
                    </div>
                    {!isCompleted && (
                      <button type="button" onClick={() => openModal(user)} className="btn btn-sm btn-secondary">
                        <FiEdit3 size={14} /> Update
                      </button>
                    )}
                  </div>

                  <div className="mt-6 flex items-center gap-4">
                    <div className="h-1.5 flex-1 overflow-hidden bg-raised">
                      <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
                    </div>
                    <span className="w-12 text-right font-mono text-ink tabular-nums">{percent}%</span>
                  </div>

                  <dl className="mt-6 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
                    <NoteField label="Latest note" value={latestNote?.note} />
                    <NoteField label="Strengths" value={latestNote?.strengths} />
                    <NoteField label="Weaknesses" value={latestNote?.weaknesses} />
                  </dl>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Popup Modal (Update progress) */}
      {editingUserId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md overflow-hidden border border-line bg-card shadow-float">
            <div className="bg-raised px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="text-base font-medium text-ink">Update progress</h3>
              <button onClick={() => setEditingUserId(null)} className="text-ink-3 hover:text-ink-2">
                <FiX size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-5">
              {/* Custom + / - Progress Control */}
              <div>
                <label className="label">
                  Progress
                </label>
                <div className="flex items-center justify-center gap-6 bg-raised p-4">
                  <button 
                    onClick={() => adjustPercent(editingUserId, -5)}
                    aria-label="Decrease by 5" className="btn btn-secondary w-10 px-0"><FiMinus size={18} />
                  </button>
                  <div className="w-20 text-center">
                    <span className="text-3xl font-medium text-ink">
                      {getDraft(editingUserId).percent}
                      <span className="text-lg text-ink-3">%</span>
                    </span>
                  </div>
                  <button 
                    onClick={() => adjustPercent(editingUserId, 5)}
                    aria-label="Increase by 5" className="btn btn-secondary w-10 px-0"><FiPlus size={18} />
                  </button>
                </div>
              </div>

              <div>
                <label className="label">Note</label>
                <input
                  type="text"
                  value={getDraft(editingUserId).note}
                  onChange={(e) => setDraftField(editingUserId, "note", e.target.value)}
                  placeholder="e.g. Completed week 2 training"
                  className="field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Strengths</label>
                  <textarea
                    rows={2}
                    value={getDraft(editingUserId).strengths}
                    onChange={(e) => setDraftField(editingUserId, "strengths", e.target.value)}
                    placeholder="e.g. Fast learner"
                    className="field"
                  />
                </div>
                <div>
                  <label className="label">Weaknesses</label>
                  <textarea
                    rows={2}
                    value={getDraft(editingUserId).weaknesses}
                    onChange={(e) => setDraftField(editingUserId, "weaknesses", e.target.value)}
                    placeholder="e.g. Communication"
                    className="field"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-line flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingUserId(null)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSubmit(editingUserId)}
                disabled={updateMutation.isPending}
                className="btn btn-primary"
              >
                {updateMutation.isPending ? "Saving" : "Save progress"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const Figure = ({ label, value }: { label: string; value: string | number }) => (
  <div>
    <dt className="text-[13px] text-ink-3">{label}</dt>
    <dd className="mt-1 text-2xl font-medium text-ink">{value}</dd>
  </div>
);

const NoteField = ({ label, value }: { label: string; value?: string }) => (
  <div className="min-w-0">
    <dt className="text-[13px] text-ink-3">{label}</dt>
    <dd className="mt-1 line-clamp-2 text-ink" title={value}>
      {value || "None yet"}
    </dd>
  </div>
);

export default HrOnbording;