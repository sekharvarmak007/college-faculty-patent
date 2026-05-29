import { useState } from 'react';
import { AlertCircle, FileText, Trash2, ShieldAlert, Download, Upload } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import OrphanedFilesPanel from './OrphanedFilesPanel';

const SystemActions = ({ isSuperAdmin, handleManualBackup, isBackingUp, api, toast, fetchLogs, fetchStats }) => {
    const [showResetModal, setShowResetModal] = useState(false);
    const [resetConfirmText, setResetConfirmText] = useState("");
    const [isResetting, setIsResetting] = useState(false);

    const [showDeleteTodayModal, setShowDeleteTodayModal] = useState(false);
    const [deleteTodayConfirmText, setDeleteTodayConfirmText] = useState("");
    const [isDeletingToday, setIsDeletingToday] = useState(false);

    const [isBackingUpState, setIsBackingUpState] = useState(false);
    const [isBackingUpToday, setIsBackingUpToday] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);

    // Restore confirm modal state
    const [showRestoreModal, setShowRestoreModal] = useState(false);
    const [pendingRestoreFile, setPendingRestoreFile] = useState(null);
    const [restoreInputRef, setRestoreInputRef] = useState(null);

    if (!isSuperAdmin) return null;

    const triggerFileDownload = async (filename) => {
        try {
            const response = await api.get(`/admin/download-backup/${filename}`, {
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            toast.error("Failed to download backup file");
        }
    };

    const runBackupAll = async () => {
        setIsBackingUpState(true);
        toast.loading("Creating system backup...", { id: 'backupToast' });
        try {
            const response = await api.post("/admin/backup");
            toast.success("Backup created successfully", { id: 'backupToast' });
            await triggerFileDownload(response.data.file);
            fetchLogs();
        } catch (err) {
            toast.error(err.response?.data?.message || "Backup failed", { id: 'backupToast' });
        } finally {
            setIsBackingUpState(false);
        }
    };

    const runBackupToday = async () => {
        setIsBackingUpToday(true);
        toast.loading("Creating today's backup...", { id: 'backupToast' });
        try {
            const response = await api.post("/admin/backupToday");
            toast.success("Today's backup created successfully", { id: 'backupToast' });
            await triggerFileDownload(response.data.file);
            fetchLogs();
        } catch (err) {
            toast.error(err.response?.data?.message || "Backup failed", { id: 'backupToast' });
        } finally {
            setIsBackingUpToday(false);
        }
    };

    // Step 1: User picks a file → show custom confirm modal instead of window.confirm
    const handleRestoreUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setPendingRestoreFile(file);
        setRestoreInputRef(e.target);
        setShowRestoreModal(true);
    };

    // Step 2: User clicks "Confirm Restore" inside the custom modal
    const confirmRestore = async () => {
        if (!pendingRestoreFile) return;
        setShowRestoreModal(false);
        setIsRestoring(true);
        toast.loading("Restoring system from backup...", { id: 'restoreToast' });

        const formData = new FormData();
        formData.append('backupFile', pendingRestoreFile);

        try {
            await api.post("/admin/restore", formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            toast.success("System successfully restored from backup!", { id: 'restoreToast' });
            fetchLogs();
            fetchStats();
        } catch (err) {
            toast.error(err.response?.data?.message || "Restore failed", { id: 'restoreToast' });
        } finally {
            setIsRestoring(false);
            setPendingRestoreFile(null);
            if (restoreInputRef) restoreInputRef.value = "";
        }
    };

    const cancelRestore = () => {
        setShowRestoreModal(false);
        setPendingRestoreFile(null);
        if (restoreInputRef) restoreInputRef.value = "";
    };

    const handleReset = async (e) => {
        e.preventDefault();
        if (resetConfirmText !== "DELETE") {
            toast.error("You must type 'DELETE' exactly to confirm.");
            return;
        }

        setIsResetting(true);
        try {
            const response = await api.post("/admin/deleteAll");
            toast.success("Database reset complete");
            if (response.data.file) {
                await triggerFileDownload(response.data.file);
            }
            setShowResetModal(false);
            setResetConfirmText("");
            fetchLogs();
            fetchStats();
        } catch (err) {
            toast.error("Reset failed: " + (err.response?.data?.message || err.message));
        } finally {
            setIsResetting(false);
        }
    };

    const handleDeleteToday = async (e) => {
        e.preventDefault();
        if (deleteTodayConfirmText !== "DELETE TODAY") {
            toast.error("You must type 'DELETE TODAY' exactly to confirm.");
            return;
        }

        setIsDeletingToday(true);
        try {
            const response = await api.post("/admin/deleteToday");
            toast.success(response.data.message);
            if (response.data.file) {
                await triggerFileDownload(response.data.file);
            }
            setShowDeleteTodayModal(false);
            setDeleteTodayConfirmText("");
            fetchLogs();
            fetchStats();
        } catch (err) {
            toast.error("Delete failed: " + (err.response?.data?.message || err.message));
        } finally {
            setIsDeletingToday(false);
        }
    };

    return (
        <>
            <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 }}
                className="bg-white rounded-2xl shadow-sm border border-red-100 overflow-hidden mt-6"
            >
                <div className="p-5 bg-red-50/50 border-b border-red-100">
                    <h2 className="text-base font-bold text-red-800 flex items-center gap-2">
                        <AlertCircle size={18} className="text-red-500" />
                        Danger Zone & System Actions
                    </h2>
                </div>
                <div className="p-5 space-y-6">
                    {/* Backup & Restore Panel */}
                    <div className="space-y-3">
                        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Backup & Restore</h3>
                        <p className="text-xs text-slate-500">
                            Download a ZIP backup of all files and data, or upload a previously downloaded backup ZIP to restore it.
                        </p>
                        <button
                            onClick={runBackupAll}
                            disabled={isBackingUpState || isRestoring}
                            className="w-full py-2 bg-white border border-emerald-200 text-emerald-600 rounded-xl text-xs font-semibold hover:bg-emerald-50 hover:border-emerald-300 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Download size={14} />
                            {isBackingUpState ? "Creating Backup..." : "Backup All Data"}
                        </button>

                        <div className="relative">
                            <input
                                type="file"
                                accept=".zip"
                                onChange={handleRestoreUpload}
                                disabled={isBackingUpState || isBackingUpToday || isRestoring}
                                className="hidden"
                                id="restore-backup-upload"
                            />
                            <label
                                htmlFor="restore-backup-upload"
                                className={`w-full py-2 bg-slate-50 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-100 hover:border-slate-350 transition-all flex items-center justify-center gap-2 cursor-pointer ${isRestoring ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                <Upload size={14} />
                                {isRestoring ? "Restoring from Backup..." : "Upload Backup ZIP to Restore"}
                            </label>
                        </div>
                    </div>

                    {/* Orphaned File Cleanup */}
                    <OrphanedFilesPanel />

                    {/* Reset options */}
                    <div className="pt-4 border-t border-red-100 space-y-3">
                        <h3 className="text-xs font-bold text-red-800 uppercase tracking-wider">Destructive Actions</h3>
                        <p className="text-xs text-slate-500">
                            Perform database cleanups. These operations are destructive and cannot be undone without a backup file.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                onClick={() => setShowDeleteTodayModal(true)}
                                className="py-2 bg-white border border-red-200 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-50 hover:border-red-300 transition-all flex items-center justify-center gap-2"
                            >
                                <Trash2 size={14} />
                                Delete Today's Entries
                            </button>

                            <button
                                onClick={() => setShowResetModal(true)}
                                className="py-2 bg-red-600 text-white rounded-xl text-xs font-semibold hover:bg-red-700 transition-all flex items-center justify-center gap-2"
                            >
                                <Trash2 size={14} />
                                Reset Entire Database
                            </button>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* ── Restore Confirm Modal ── */}
            <AnimatePresence>
                {showRestoreModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={cancelRestore}
                    >
                        <motion.div
                            initial={{ scale: 0.93, opacity: 0, y: 16 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.93, opacity: 0, y: 16 }}
                            transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-7 border border-amber-100"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Icon */}
                            <div className="w-14 h-14 bg-amber-50 border border-amber-200 text-amber-500 rounded-full flex items-center justify-center mb-5 mx-auto shadow-sm">
                                <Upload size={26} />
                            </div>

                            <h2 className="text-xl font-bold text-slate-900 mb-1 text-center">
                                Restore from Backup?
                            </h2>
                            <p className="text-slate-500 text-sm text-center mb-3">
                                You selected:
                            </p>
                            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 mb-5 flex items-center gap-2">
                                <FileText size={15} className="text-slate-400 shrink-0" />
                                <span className="text-xs font-mono text-slate-700 truncate">
                                    {pendingRestoreFile?.name}
                                </span>
                            </div>

                            <p className="text-sm text-slate-500 mb-6 text-center leading-relaxed">
                                This will <strong className="text-red-500">replace all existing patents</strong> with the data from this backup. This action cannot be undone.
                            </p>

                            <div className="flex gap-3">
                                <button
                                    onClick={cancelRestore}
                                    className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition-colors text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmRestore}
                                    className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-semibold transition-all text-sm shadow-md shadow-amber-200"
                                >
                                    Yes, Restore
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Reset Database Modal */}
            <AnimatePresence>
                {showResetModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => setShowResetModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.96, opacity: 0 }}
                            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-7"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4 mx-auto">
                                <ShieldAlert size={24} />
                            </div>

                            <h2 className="text-xl font-bold text-slate-900 mb-2 text-center">
                                Reset Database?
                            </h2>
                            <p className="text-slate-500 text-sm mb-6 text-center">
                                This action is permanent and will <strong className="text-red-500">delete all patent entries and all physical uploads</strong>. Please ensure you have a backup downloaded first.
                            </p>

                            <form onSubmit={handleReset} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-600 mb-1.5">
                                        Type <strong>DELETE</strong> to confirm
                                    </label>
                                    <input
                                        type="text"
                                        value={resetConfirmText}
                                        onChange={(e) => setResetConfirmText(e.target.value)}
                                        className="w-full px-4 py-2.5 border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-300 focus:border-red-400 transition-all text-sm text-center font-bold tracking-widest"
                                        placeholder="DELETE"
                                        required
                                    />
                                </div>

                                <div className="flex gap-3 pt-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowResetModal(false)}
                                        className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition-colors text-sm"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isResetting || resetConfirmText !== "DELETE"}
                                        className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-all disabled:opacity-50 text-sm"
                                    >
                                        {isResetting ? "Resetting..." : "Confirm Reset"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Delete Today's Data Modal */}
            <AnimatePresence>
                {showDeleteTodayModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => setShowDeleteTodayModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.96, opacity: 0 }}
                            className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-7"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4 mx-auto">
                                <ShieldAlert size={24} />
                            </div>

                            <h2 className="text-xl font-bold text-slate-900 mb-2 text-center">
                                Delete Today's Entries?
                            </h2>
                            <p className="text-slate-500 text-sm mb-6 text-center">
                                This will <strong className="text-red-500">delete only the patent entries created today</strong> along with their files. Other entries will remain untouched.
                            </p>

                            <form onSubmit={handleDeleteToday} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-600 mb-1.5">
                                        Type <strong>DELETE TODAY</strong> to confirm
                                    </label>
                                    <input
                                        type="text"
                                        value={deleteTodayConfirmText}
                                        onChange={(e) => setDeleteTodayConfirmText(e.target.value)}
                                        className="w-full px-4 py-2.5 border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-300 focus:border-red-400 transition-all text-sm text-center font-bold tracking-widest"
                                        placeholder="DELETE TODAY"
                                        required
                                    />
                                </div>

                                <div className="flex gap-3 pt-3">
                                    <button
                                        type="button"
                                        onClick={() => setShowDeleteTodayModal(false)}
                                        className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition-colors text-sm"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isDeletingToday || deleteTodayConfirmText !== "DELETE TODAY"}
                                        className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-all disabled:opacity-50 text-sm"
                                    >
                                        {isDeletingToday ? "Deleting..." : "Confirm Delete"}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default SystemActions;
