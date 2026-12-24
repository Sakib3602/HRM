import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FiUploadCloud,
  FiSearch,
  FiTrash2,
  FiDownload,
  FiFileText,
  FiFile,
  FiInbox,
  FiHardDrive,
} from 'react-icons/fi';
import { EmptyState, Loading } from '../../Common/ui';
import useAxiosHr from '../../URI/useAxiosHr';
import { useAlert } from '../../Common/Alert/useAlert';
import Alert from '../../Common/Alert/Alert';


interface DocFormValues {
  name: string;
}

interface HrDoc {
  _id: string;
  name: string;
  fileUrl: string;
  fileType: string;
  originalFileName: string;
  uploadedBy: { name: string; email: string };
  createdAt: string;
}

interface StorageInfo {
  usedFormatted: string;
  limitFormatted: string;
  percentUsed: number;
}

const HrDocuments: React.FC = () => {
  const axiosHr = useAxiosHr();
  const queryClient = useQueryClient();
  const { alert, showAlert, hideAlert } = useAlert();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DocFormValues>();

  const { data: documents = [], isLoading } = useQuery<HrDoc[]>({
    queryKey: ['hr-documents', searchTerm],
    queryFn: async () => {
      const res = await axiosHr.get('/documents', { params: { search: searchTerm } });
      return res.data;
    },
  });

  const { data: storage } = useQuery<StorageInfo>({
    queryKey: ['hr-storage'],
    queryFn: async () => {
      const res = await axiosHr.get('/documents/storage');
      return res.data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (data: DocFormValues) => {
      if (!selectedFile) throw new Error('No file selected');

      const formData = new FormData();
      formData.append('name', data.name);
      formData.append('file', selectedFile);

      const res = await axiosHr.post('/documents', formData);
      return res.data;
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Document uploaded', message: 'The file has been saved successfully.', duration: 3 });
      reset();
      setSelectedFile(null);
      queryClient.invalidateQueries({ queryKey: ['hr-documents'] });
      queryClient.invalidateQueries({ queryKey: ['hr-storage'] });
    },
    onError: (err: unknown) => {
      const apiMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showAlert({
        type: 'error',
        title: 'Upload failed',
        message: apiMessage || 'Something went wrong while uploading.',
        duration: 5,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      setDeletingId(id);
      await axiosHr.delete(`/documents/${id}`);
    },
    onSuccess: () => {
      showAlert({ type: 'success', title: 'Document removed', message: 'The file has been deleted.', duration: 3 });
      queryClient.invalidateQueries({ queryKey: ['hr-documents'] });
      queryClient.invalidateQueries({ queryKey: ['hr-storage'] });
    },
    onError: (err: unknown) => {
      const apiMessage = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      showAlert({
        type: 'error',
        title: 'Delete failed',
        message: apiMessage || 'Could not remove the document.',
        duration: 4,
      });
    },
    onSettled: () => setDeletingId(null),
  });

  const onSubmit = (data: DocFormValues) => {
    if (!selectedFile) {
      showAlert({ type: 'warning', title: 'No file selected', message: 'Please choose a file to upload.', duration: 3 });
      return;
    }
    uploadMutation.mutate(data);
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="space-y-6">
      {alert && (
        <Alert type={alert.type} title={alert.title} message={alert.message} duration={alert.duration} onClose={hideAlert} />
      )}

      {/* Page Header */}
      <div>
        <h1 className="page-title">HR documents</h1>
        <p className="mt-1 text-ink-2">Upload and manage company documents, policies, and files</p>
      </div>

      {/* Storage Usage Bar */}
      {storage && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-ink">
              <FiHardDrive size={16} />
              <span className="text-sm font-medium">Storage used</span>
            </div>
              <span className="text-sm text-ink-2">
              {storage.usedFormatted} of {storage.limitFormatted}
            </span>
          </div>
            <div className="w-full h-2.5 bg-raised overflow-hidden">
            <div
              className={`h-full transition-colors ${
                  storage.percentUsed >= 90 ? 'bg-bad' : 'bg-accent'
              }`}
              style={{ width: `${storage.percentUsed}%` }}
            />
          </div>
          {storage.percentUsed >= 90 && (
            <p className="text-xs text-bad font-medium mt-2">
              Storage almost full. Delete unused files or contact support to increase your limit.
            </p>
          )}
        </div>
      )}

      {/* Upload Form */}
      <div className="card p-6">
        <div className="flex items-center mb-5">
          <h2 className="text-base font-medium text-ink">Upload a document</h2>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
          <div>
            <label className="label">Document name</label>
            <input
              type="text"
              placeholder="e.g. Employee handbook 2026"
              className="field"
              {...register('name', { required: 'Document name is required' })}
            />
            {errors.name && <p className="field-error">{errors.name.message}</p>}
          </div>

          <div>
            <label className="label">File (PDF, DOC, XLSX)</label>
            <label className="field flex cursor-pointer items-center gap-2 border-dashed text-ink-2 focus-within:outline-2 focus-within:outline-accent">
              <FiUploadCloud size={16} className="shrink-0" />
              <span className="truncate">{selectedFile ? selectedFile.name : 'Choose a file'}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx"
                className="sr-only"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div className="sm:col-span-2 pt-1">
            <button
              type="submit"
              disabled={uploadMutation.isPending}
              className="btn btn-primary"
            >
              <FiUploadCloud size={16} />
              {uploadMutation.isPending ? 'Uploading' : 'Upload document'}
            </button>
          </div>
        </form>
      </div>

      {/* Documents Table */}
      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-line">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="text-base font-medium text-ink">All documents</h2>

            <div className="relative">
              <FiSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
              <input
                type="text"
                placeholder="Search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="field pl-9 w-64"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <Loading label="Loading documents" />
        ) : documents.length === 0 ? (
          <EmptyState icon={<FiInbox size={24} />} title={searchTerm ? "No documents match your search" : "No documents uploaded yet"} />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Uploaded by</th>
                  <th>Date</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => {
                  return (
                    <tr key={doc._id} className="border-b border-line last:border-0 hover:bg-raised transition-colors">
                      <td>
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 text-ink-3">{doc.fileType === 'pdf' ? <FiFileText size={16} /> : <FiFile size={16} />}</span>
                          <div className="min-w-0">
                            <p className="font-medium text-ink truncate">{doc.name}</p>
                            <p className="text-xs text-ink-3">{doc.fileType}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-ink-2">{doc.uploadedBy?.name}</td>
                      <td className="text-ink-2">{formatDate(doc.createdAt)}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm btn-secondary"
                          >
                            View
                          </a>
                          <a
                            href={doc.fileUrl}
                            download={doc.originalFileName}
                            className="btn btn-sm btn-secondary"
                          >
                            <FiDownload size={13} /> Download
                          </a>
                          <button
                            aria-label={`Remove ${doc.name}`}
                            onClick={() => deleteMutation.mutate(doc._id)}
                            disabled={deletingId === doc._id}
                            className="btn btn-sm btn-danger"
                          >
                            <FiTrash2 size={13} />
                            {deletingId === doc._id && 'Removing'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default HrDocuments;