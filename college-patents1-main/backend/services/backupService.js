import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import archiver from 'archiver';
import util from 'util';
import dotenv from 'dotenv';

dotenv.config();

const execPromise = util.promisify(exec);

// Paths
const BACKUP_DIR = path.join(process.cwd(), 'backups');
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

// Ensure backup dir exists
if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

export const createBackup = async (onlyToday = false) => {
    try {
        console.log(`🔄 Starting automated backup process${onlyToday ? ' (TODAY ONLY)' : ''}...`);
        const dateStr = new Date().toISOString().replace(/:/g, '-').split('.')[0];
        const jsonFileName = `database-${dateStr}${onlyToday ? '-today' : ''}.json`;
        const jsonFilePath = path.join(BACKUP_DIR, jsonFileName);
        const zipFileName = `backup-${dateStr}${onlyToday ? '-today' : ''}.zip`;
        const zipFilePath = path.join(BACKUP_DIR, zipFileName);

        // 1. Dump Database
        console.log(`📡 Dumping MySQL Database to ${jsonFileName}...`);

        const { db } = await import('../db.js');
        let patents = [];
        if (onlyToday) {
            // Select patents created today
            const [rows] = await db.query('SELECT * FROM patents WHERE DATE(created_at) = CURDATE()');
            patents = rows;
        } else {
            const [rows] = await db.query('SELECT * FROM patents');
            patents = rows;
        }

        const [admins] = await db.query('SELECT * FROM admins');
        const [auditLogs] = await db.query('SELECT * FROM audit_logs');

        fs.writeFileSync(jsonFilePath, JSON.stringify({ patents, admins, auditLogs }, null, 2));

        console.log('✅ Database dump complete.');

        // 2. Compress Database & Uploads to ZIP
        console.log(`📦 Zipping database and uploads into ${zipFileName}...`);

        await new Promise((resolve, reject) => {
            const output = fs.createWriteStream(zipFilePath);
            const archive = archiver('zip', {
                zlib: { level: 9 } // Maximum compression
            });

            output.on('close', () => {
                console.log(`✅ Zipping complete. Archive is ${archive.pointer()} total bytes.`);
                resolve();
            });

            archive.on('error', (err) => {
                reject(err);
            });

            archive.pipe(output);

            // Add the JSON dump to the root of the ZIP
            archive.file(jsonFilePath, { name: jsonFileName });

            // Add the uploads folder to the root of the ZIP
            // Only add uploads if we are doing a full backup, or maybe always add them? 
            // It's safer to always include them.
            if (fs.existsSync(UPLOADS_DIR)) {
                archive.directory(UPLOADS_DIR, 'uploads');
            }

            archive.finalize();
        });

        // 3. Cleanup the temporary raw JSON file
        if (fs.existsSync(jsonFilePath)) {
            fs.unlinkSync(jsonFilePath);
        }

        console.log(`✨ Backup process finished successfully: ${zipFileName}`);

        // 4. Auto-Rotation (3 Days) - Only for full backups
        if (!onlyToday) {
            autoRotateBackups();
        }

        return { success: true, message: "Backup completed successfully", file: zipFileName };

    } catch (error) {
        console.error('❌ Backup process failed:', error);
        return { success: false, message: "Backup process failed", error: error.message };
    }
};

export const restoreBackup = async (zipFilePath, originalFileName = null) => {
    try {
        console.log(`🔄 Starting restore process from: ${originalFileName || zipFilePath}`);
        const AdmZip = (await import('adm-zip')).default;

        const zip = new AdmZip(zipFilePath);

        // 1. Extract JSON dump
        let dbJsonEntry = null;
        for (const entry of zip.getEntries()) {
            // Find the database JSON file
            if (entry.entryName.startsWith('database-') && entry.entryName.endsWith('.json')) {
                dbJsonEntry = entry;
                break;
            }
        }

        if (!dbJsonEntry) {
            throw new Error("No database JSON dump found in the backup file. The ZIP file may be corrupted.");
        }

        // Determine scope by checking both the internal JSON filename AND the original backup filename
        const internalFileName = dbJsonEntry.entryName;
        const isTodayOnlyInternal = internalFileName.includes('-today');
        const isTodayOnlyOriginal = originalFileName ? originalFileName.includes('-today') : false;
        
        // Prefer original filename info if available, fallback to internal
        const isTodayOnly = originalFileName ? isTodayOnlyOriginal : isTodayOnlyInternal;
        
        console.log(`📂 Found database dump: ${internalFileName}`);
        console.log(`📋 Restore Scope: ${isTodayOnly ? 'TODAY ONLY (restored data from specific date)' : 'FULL DATABASE (complete restore)'}`);
        
        const jsonContent = zip.readAsText(dbJsonEntry);
        const data = JSON.parse(jsonContent);

        const { db } = await import('../db.js');

        // Strict regex to check if a value is an ISO datetime string format
        const dateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

        // Log record counts before restore
        const patentCount = data.patents ? data.patents.length : 0;
        const auditLogCount = data.auditLogs ? data.auditLogs.length : 0;
        console.log(`📊 Backup contains: ${patentCount} patents, ${auditLogCount} audit logs`);

        // Restore patents
        if (data.patents) {
            console.log(`📡 Restoring ${patentCount} patents...`);
            
            // Only delete if this is a full backup; for today-only restore we replace today's records
            if (isTodayOnly) {
                console.log('  → Deleting today\'s existing patents to restore today-specific backup...');
                await db.query('DELETE FROM patents WHERE DATE(created_at) = CURDATE()');
            } else {
                console.log('  → Full restore: Deleting ALL patents for complete database restore...');
                await db.query('DELETE FROM patents');
            }

            if (patentCount > 0) {
                const keys = Object.keys(data.patents[0]);
                const values = data.patents.map(p => keys.map(k => {
                    const val = p[k];
                    if (val && typeof val === 'string' && dateRegex.test(val)) {
                        return val.slice(0, 19).replace('T', ' ');
                    }
                    return val;
                }));
                await db.query(`INSERT INTO patents (${keys.join(', ')}) VALUES ?`, [values]);
                console.log(`  ✅ Successfully restored ${patentCount} patents`);
            } else {
                console.log('  ℹ️ No patents in backup to restore');
            }
        }

        // Restore audit logs
        if (data.auditLogs) {
            console.log(`📡 Restoring ${auditLogCount} audit logs...`);
            
            if (isTodayOnly) {
                console.log('  → Deleting today\'s audit logs...');
                await db.query('DELETE FROM audit_logs WHERE DATE(timestamp) = CURDATE()');
            } else {
                console.log('  → Full restore: Deleting ALL audit logs...');
                await db.query('DELETE FROM audit_logs');
            }

            if (auditLogCount > 0) {
                const keys = Object.keys(data.auditLogs[0]);
                const values = data.auditLogs.map(l => keys.map(k => {
                    const val = l[k];
                    if (val && typeof val === 'string' && dateRegex.test(val)) {
                        return val.slice(0, 19).replace('T', ' ');
                    }
                    return val;
                }));
                await db.query(`INSERT INTO audit_logs (${keys.join(', ')}) VALUES ?`, [values]);
                console.log(`  ✅ Successfully restored ${auditLogCount} audit logs`);
            } else {
                console.log('  ℹ️ No audit logs in backup to restore');
            }
        }

        // 2. Extract uploads directory directly over the existing one
        console.log('📂 Restoring uploads folder...');
        try {
            zip.extractAllTo(process.cwd(), true); // Overwrite existing files
            console.log('  ✅ Uploads restored successfully');
        } catch (uploadErr) {
            console.warn('⚠️ Warning: Could not restore uploads, but database was restored:', uploadErr.message);
        }

        const message = isTodayOnly 
            ? "Today's data restored successfully" 
            : "Full database restored successfully";
        console.log(`✨ Restore process finished: ${message}`);
        return { 
            success: true, 
            message: message,
            scope: isTodayOnly ? 'today_only' : 'full_database',
            recordsRestored: {
                patents: patentCount,
                auditLogs: auditLogCount
            }
        };
    } catch (error) {
        console.error('❌ Restore process failed:', error);
        return { 
            success: false, 
            message: "Restore process failed: " + error.message, 
            error: error.message 
        };
    }
};

function autoRotateBackups() {
    console.log('🧹 Running 3-Day Backup Auto-Rotation...');
    const RETENTION_DAYS = 3;
    const now = Date.now();
    const KEEP_TIME_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

    try {
        const files = fs.readdirSync(BACKUP_DIR);
        let deletedCount = 0;

        files.forEach(file => {
            if (file.endsWith('.zip') && file.startsWith('backup-') && !file.includes('-today')) {
                const filePath = path.join(BACKUP_DIR, file);
                const stats = fs.statSync(filePath);

                // Calculate age of file in milliseconds
                const fileAge = now - stats.mtimeMs;

                if (fileAge > KEEP_TIME_MS) {
                    fs.unlinkSync(filePath);
                    console.log(`🗑️ Deleted old backup: ${file}`);
                    deletedCount++;
                }
            }
        });

        console.log(`✅ Rotation complete. Deleted ${deletedCount} old backup(s).`);
    } catch (err) {
        console.error('❌ Auto-rotation failed to clean up old files:', err);
    }
}
