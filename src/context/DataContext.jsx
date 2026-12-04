import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  db,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  writeBatch
} from '../lib/firebase';
import {
  computeDailyIbadahMetrics,
  formatClassDivisionLabel,
  isSameClassAndDivision,
  normalizeClassStr,
  normalizeDivisionStr
} from '../utils/analytics';
import {
  removeSavedSession,
  migrateLocalSessionMadrasaCode,
  isRecordApproved,
  isRecordRejected,
  isRecordRemoved
} from '../utils/sessions';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [madrasas, setMadrasas] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [ibadahRecords, setIbadahRecords] = useState([]);
  const [homework, setHomework] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [fees, setFees] = useState([]);
  const [teacherCheckIns, setTeacherCheckIns] = useState([]);
  const [diaryEntries, setDiaryEntries] = useState([]);
  const [exams, setExams] = useState([]);

  const [dataLoaded, setDataLoaded] = useState({
    madrasas: false,
    teachers: false,
    students: false
  });
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState('connecting'); // connecting, synced, error
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type, id: Date.now() });
    setTimeout(() => {
      setToastMessage(prev => (prev?.message === message ? null : prev));
    }, 4000);
  };

  // Live Firestore mode: mock seeding disabled
  const checkAndSeedData = async () => {};

  // Attach real-time listeners (onSnapshot) to all collections
  useEffect(() => {
    let unsubs = [];

    const setupListeners = async () => {
      setSyncStatus('connecting');
      try {
        await checkAndSeedData();

        // 1. Madrasas
        unsubs.push(
          onSnapshot(collection(db, 'madrasas'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setMadrasas(list);
            setSyncStatus('synced');
            setDataLoaded(prev => ({ ...prev, madrasas: true }));
          }, (err) => {
            console.error('Firestore madrasas listener error:', err);
            setSyncStatus('error');
            setDataLoaded(prev => ({ ...prev, madrasas: true }));
          })
        );

        // 2. Teachers - deduplicated, non-removed & normalized approval flags
        unsubs.push(
          onSnapshot(collection(db, 'teachers'), (snapshot) => {
            const docMap = new Map();
            snapshot.docs.forEach(docSnap => {
              const data = docSnap.data();
              if (data && !isRecordRemoved(data)) {
                const approvedFlag = isRecordApproved(data);
                const rejectedFlag = !approvedFlag && isRecordRejected(data);
                docMap.set(docSnap.id, {
                  id: docSnap.id,
                  ...data,
                  approved: approvedFlag ? true : (data.approved ?? false),
                  isApproved: approvedFlag ? true : (data.isApproved ?? false),
                  normalizedStatus: approvedFlag ? 'approved' : (rejectedFlag ? 'rejected' : 'pending')
                });
              }
            });
            setTeachers(Array.from(docMap.values()));
            setDataLoaded(prev => ({ ...prev, teachers: true }));
          }, (err) => {
            console.error('Firestore teachers listener error:', err);
            setDataLoaded(prev => ({ ...prev, teachers: true }));
          })
        );

        // 3. Students - deduplicated, non-removed & normalized approval flags
        unsubs.push(
          onSnapshot(collection(db, 'students'), (snapshot) => {
            const docMap = new Map();
            snapshot.docs.forEach(docSnap => {
              const data = docSnap.data();
              if (data && !isRecordRemoved(data)) {
                const approvedFlag = isRecordApproved(data);
                const rejectedFlag = !approvedFlag && isRecordRejected(data);
                docMap.set(docSnap.id, {
                  id: docSnap.id,
                  ...data,
                  approved: approvedFlag ? true : (data.approved ?? false),
                  isApproved: approvedFlag ? true : (data.isApproved ?? false),
                  normalizedStatus: approvedFlag ? 'approved' : (rejectedFlag ? 'rejected' : 'pending')
                });
              }
            });
            setStudents(Array.from(docMap.values()));
            setDataLoaded(prev => ({ ...prev, students: true }));
          }, (err) => {
            console.error('Firestore students listener error:', err);
            setDataLoaded(prev => ({ ...prev, students: true }));
          })
        );

        // 4. Attendance
        unsubs.push(
          onSnapshot(collection(db, 'attendance'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAttendance(list);
          })
        );

        // 5. Ibadah Records
        unsubs.push(
          onSnapshot(collection(db, 'ibadah_records'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setIbadahRecords(list);
          })
        );

        // 6. Homework
        unsubs.push(
          onSnapshot(collection(db, 'homework'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setHomework(list);
          })
        );

        // 7. Leave Requests
        unsubs.push(
          onSnapshot(collection(db, 'leave_requests'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setLeaveRequests(list);
          })
        );

        // 8. Announcements
        unsubs.push(
          onSnapshot(collection(db, 'announcements'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setAnnouncements(list);
          })
        );

        // 9. Fees
        unsubs.push(
          onSnapshot(collection(db, 'fees'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setFees(list);
          }, (err) => {
            console.error('Firestore fees listener error:', err);
          })
        );

        // 10. Teacher Check-Ins / Check-Outs
        unsubs.push(
          onSnapshot(collection(db, 'teacher_checkins'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setTeacherCheckIns(list);
          }, (err) => {
            console.error('Firestore teacher_checkins listener error:', err);
          })
        );

        // 11. Class Diary Entries
        unsubs.push(
          onSnapshot(collection(db, 'diary_entries'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setDiaryEntries(list);
          }, (err) => {
            console.error('Firestore diary_entries listener error:', err);
          })
        );

        // 12. Exams & Class Tests
        unsubs.push(
          onSnapshot(collection(db, 'exams'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setExams(list);
          }, (err) => {
            console.error('Firestore exams listener error:', err);
          })
        );

        setLoading(false);
      } catch (e) {
        console.error('Error setting up firestore listeners:', e);
        setSyncStatus('error');
        setLoading(false);
      }
    };

    setupListeners();

    return () => {
      unsubs.forEach(unsub => unsub && unsub());
    };
  }, []);

  // CRUD Actions
  // 1. Madrasas
  const addMadrasa = async (data) => {
    try {
      const docRef = doc(db, 'madrasas', data.code);
      await setDoc(docRef, {
        ...data,
        status: data.status || 'Active',
        created_at: new Date().toISOString()
      });
      showToast(`Madrasa ${data.name} onboarded successfully!`);
      return { success: true, id: data.code };
    } catch (err) {
      console.error(err);
      showToast(`Failed to add Madrasa: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateMadrasa = async (id, updates) => {
    try {
      await updateDoc(doc(db, 'madrasas', id), updates);
      showToast('Madrasa details updated!');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  /**
   * Atomically rename a Madrasa Code and cascade-update all 11 related Firestore collections.
   */
  const updateMadrasaCode = async (madrasaObj, rawNewCode) => {
    try {
      const oldCode = (madrasaObj?.code || '').trim().toUpperCase();
      const oldId = madrasaObj?.id || oldCode;
      const newCode = (rawNewCode || '').trim().toUpperCase().replace(/\s+/g, '');

      if (!newCode || newCode.length < 2) {
        showToast('Madrasa Code must be at least 2 characters.', 'error');
        return { success: false, error: 'Code too short' };
      }
      if (/[/\\?#]/.test(newCode)) {
        showToast('Madrasa Code cannot contain /, \\, ?, or # characters.', 'error');
        return { success: false, error: 'Invalid characters' };
      }
      if (newCode === oldCode) {
        showToast('New Madrasa Code is the same as the current code.', 'error');
        return { success: false, error: 'Unchanged code' };
      }

      const duplicate = madrasas.find(
        m => m.id !== oldId &&
             ((m.code || '').trim().toUpperCase() === newCode || (m.id || '').trim().toUpperCase() === newCode)
      );
      if (duplicate) {
        showToast(`Madrasa Code "${newCode}" is already used by ${duplicate.name || 'another madrasa'}.`, 'error');
        return { success: false, error: 'Duplicate code' };
      }

      // Queue all batch operations and commit in chunks of 450 (Firestore batch limit is 500)
      const ops = [];
      const { id: _discardId, ...rawMadrasaFields } = madrasaObj || {};
      const nextMadrasaPayload = {
        ...rawMadrasaFields,
        code: newCode,
        previous_code: oldCode,
        updated_at: new Date().toISOString()
      };

      if (oldId !== newCode) {
        ops.push((batch) => {
          batch.set(doc(db, 'madrasas', newCode), nextMadrasaPayload);
          batch.delete(doc(db, 'madrasas', oldId));
        });
      } else {
        ops.push((batch) => {
          batch.update(doc(db, 'madrasas', oldId), nextMadrasaPayload);
        });
      }

      const cascadeCollections = [
        'teachers',
        'students',
        'attendance',
        'ibadah_records',
        'homework',
        'leave_requests',
        'announcements',
        'fees',
        'teacher_checkins',
        'diary_entries',
        'exams'
      ];

      let cascadedCount = 0;
      for (const colName of cascadeCollections) {
        const snap = await getDocs(collection(db, colName));
        for (const docSnap of snap.docs) {
          const data = docSnap.data();
          if (!data) continue;
          const docCode = (data.madrasa_code || '').trim().toUpperCase();
          const docCodeAlt = (data.madrasaCode || '').trim().toUpperCase();
          const matches =
            docCode === oldCode ||
            docCode === oldId.toUpperCase() ||
            docCodeAlt === oldCode ||
            data.madrasaId === oldId;

          if (matches) {
            cascadedCount++;
            const patch = {
              madrasa_code: newCode,
              updated_at: new Date().toISOString()
            };
            if ('madrasaCode' in data) patch.madrasaCode = newCode;
            if ('madrasaId' in data) patch.madrasaId = newCode;
            if (colName === 'fees' && (data.creator_id === oldCode || data.creator_id === oldId)) {
              patch.creator_id = newCode;
            }
            ops.push((batch) => {
              batch.update(doc(db, colName, docSnap.id), patch);
            });
          }
        }
      }

      const CHUNK_SIZE = 440;
      for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        const slice = ops.slice(i, i + CHUNK_SIZE);
        slice.forEach(applyOp => applyOp(batch));
        await batch.commit();
      }

      migrateLocalSessionMadrasaCode(oldCode, newCode, madrasaObj?.name);
      showToast(`Madrasa Code updated ${oldCode} → ${newCode} across ${cascadedCount} related record(s)!`);
      return { success: true, newCode, cascadedCount };
    } catch (err) {
      console.error('Cascade code update failed:', err);
      showToast(`Failed to update Madrasa Code: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const deleteMadrasa = async (id) => {
    try {
      const targetMadrasa = madrasas.find(m => m.id === id || m.code === id);
      const targetCode = targetMadrasa?.code || id;
      const targetId = targetMadrasa?.id || id;

      // 1. Delete madrasa document
      await deleteDoc(doc(db, 'madrasas', targetId));

      // 2. Cascade delete all associated records
      const collectionsToClean = [
        'students', 'teachers', 'attendance', 'homework',
        'leave_requests', 'ibadah_records', 'fees',
        'teacher_checkins', 'diary_entries', 'exams', 'announcements'
      ];
      for (const colName of collectionsToClean) {
        const snap = await getDocs(collection(db, colName));
        for (const docSnap of snap.docs) {
          const data = docSnap.data();
          if (data && (data.madrasa_code === targetCode || data.madrasa_code === targetId || data.madrasaId === targetId)) {
            await deleteDoc(doc(db, colName, docSnap.id));
          }
        }
      }

      showToast(`Madrasa ${targetMadrasa?.name || targetCode} and all associated records removed.`);
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  // 2. Teachers
  const registerUsthad = async (data) => {
    try {
      const docRef = await addDoc(collection(db, 'teachers'), {
        ...data,
        approvalStatus: 'Pending',
        status: 'pending',
        approved: false,
        isApproved: false,
        created_at: new Date().toISOString()
      });
      showToast('Registration submitted! Sent to Sadar Usthad for approval.');
      return { success: true, id: docRef.id };
    } catch (err) {
      showToast(`Registration failed: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const approveUsthad = async (teacherId) => {
    try {
      await updateDoc(doc(db, 'teachers', teacherId), {
        approvalStatus: 'Approved',
        status: 'approved',
        approved: true,
        isApproved: true,
        approved_at: new Date().toISOString()
      });
      showToast('Usthad registration approved and class assignments activated!');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const rejectUsthad = async (teacherId) => {
    try {
      await updateDoc(doc(db, 'teachers', teacherId), {
        approvalStatus: 'Rejected',
        status: 'Rejected',
        approved: false,
        isApproved: false
      });
      showToast('Usthad registration rejected.');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const removeTeacher = async (teacherId, teacherName) => {
    try {
      const target = teachers.find(t => t.id === teacherId);
      await deleteDoc(doc(db, 'teachers', teacherId));
      if (target) {
        removeSavedSession({
          role: 'usthad',
          madrasaCode: target.madrasa_code,
          recordId: teacherId,
          name: target.name || teacherName,
          phone: target.phone
        });
      }
      showToast(`Usthad ${teacherName || ''} removed from Madrasa.`);
      return { success: true };
    } catch (err) {
      showToast(`Failed to remove Usthad: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 3. Students
  const registerStudent = async (data) => {
    try {
      const normalizedMadrasa = (data.madrasa_code || '').trim().toUpperCase();
      const normalizedClass = normalizeClassStr(data.class_name);
      const normalizedDiv = normalizeDivisionStr(data.division);

      // Find matching approved Usthad strictly assigned to this Madrasa, Class, and Division
      const assignedTeacher = teachers.find(t =>
        (t.madrasa_code || '').trim().toUpperCase() === normalizedMadrasa &&
        !isRecordRemoved(t) &&
        isRecordApproved(t) &&
        t.classes?.some(c => isSameClassAndDivision(c.class_name, c.division, normalizedClass, normalizedDiv))
      ) || null;

      const isAutoApprove = !!data.autoApprove;
      const { autoApprove: _ignoredAuto, ...cleanData } = data;
      const studentData = {
        ...cleanData,
        madrasa_code: normalizedMadrasa,
        class_name: normalizedClass || cleanData.class_name,
        division: normalizedDiv,
        roll_number: Number(data.roll_number) || 1,
        usthad_id: assignedTeacher ? assignedTeacher.id : null,
        usthad_name: assignedTeacher ? assignedTeacher.name : (cleanData.usthad_name || null),
        approvalStatus: isAutoApprove ? 'Approved' : 'Pending Usthad Approval',
        status: isAutoApprove ? 'approved' : 'pending',
        approved: isAutoApprove,
        isApproved: isAutoApprove,
        ...(isAutoApprove ? { approved_at: new Date().toISOString() } : {}),
        created_at: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'students'), studentData);
      showToast(isAutoApprove ? 'Student admitted and enrolled in class!' : 'Student registered! Sent to Class Usthad for approval.');
      return { success: true, id: docRef.id, assignedTeacher };
    } catch (err) {
      showToast(`Student registration failed: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const approveStudent = async (studentId) => {
    try {
      await updateDoc(doc(db, 'students', studentId), {
        approvalStatus: 'Approved',
        status: 'approved',
        approved: true,
        isApproved: true,
        approved_at: new Date().toISOString()
      });
      showToast('Student approved and enrolled in class roster!');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const rejectStudent = async (studentId) => {
    try {
      await updateDoc(doc(db, 'students', studentId), {
        approvalStatus: 'Rejected',
        status: 'Rejected',
        approved: false,
        isApproved: false
      });
      showToast('Student enrollment request declined.');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const removeStudent = async (studentId, studentName) => {
    try {
      const target = students.find(s => s.id === studentId);
      await deleteDoc(doc(db, 'students', studentId));
      if (target) {
        removeSavedSession({
          role: 'student',
          madrasaCode: target.madrasa_code,
          recordId: studentId,
          name: target.name || studentName,
          phone: target.phone
        });
      }
      showToast(`Student ${studentName || ''} removed from class.`);
      return { success: true };
    } catch (err) {
      showToast(`Failed to remove student: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 4. Attendance
  const markAttendance = async (records) => {
    try {
      // records is array of { student_id, madrasa_code, class_name, division, date, status, is_late, arrival_time, note, markedByUsthadId, markedByUsthadName, isSubstitute }
      for (const rec of records) {
        const existingMatches = attendance.filter(a =>
          a.student_id === rec.student_id &&
          a.date === rec.date
        );

        const payload = {
          status: rec.status,
          is_late: !!rec.is_late || rec.status === 'Late',
          arrival_time: rec.arrival_time || '',
          note: rec.note || '',
          markedByUsthadId: rec.markedByUsthadId || null,
          markedByUsthadName: rec.markedByUsthadName || null,
          isSubstitute: !!rec.isSubstitute,
          updated_at: new Date().toISOString()
        };

        if (existingMatches.length > 0) {
          for (const existing of existingMatches) {
            await updateDoc(doc(db, 'attendance', existing.id), payload);
          }
        } else {
          await addDoc(collection(db, 'attendance'), {
            ...rec,
            ...payload,
            created_at: new Date().toISOString()
          });
        }
      }
      showToast('Attendance saved and synchronized in real time!');
      return { success: true };
    } catch (err) {
      showToast(`Attendance save error: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 5. Ibadah
  const recordIbadah = async (record) => {
    try {
      const existing = ibadahRecords.find(ib =>
        ib.student_id === record.student_id &&
        ib.date === record.date
      );

      const metrics = computeDailyIbadahMetrics(record);

      const payload = {
        ...record,
        quran_pages: metrics.quranPages,
        swalath_count: metrics.swalathCount,
        book_reading_count: metrics.bookReadingCount,
        prayers_completed: metrics.prayersCount,
        completion_rate: metrics.completionRate,
        score: metrics.score,
        updated_at: new Date().toISOString()
      };

      if (existing) {
        await updateDoc(doc(db, 'ibadah_records', existing.id), payload);
      } else {
        await addDoc(collection(db, 'ibadah_records'), {
          ...payload,
          created_at: new Date().toISOString()
        });
      }
      showToast('Ibadah report saved to Firestore!');
      return { success: true };
    } catch (err) {
      showToast(`Ibadah save error: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 6. Homework & Evaluation
  const addHomework = async (data) => {
    try {
      await addDoc(collection(db, 'homework'), {
        ...data,
        submissions: data.submissions || {},
        status: 'Active',
        created_at: new Date().toISOString()
      });
      showToast('New homework assignment posted!');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateHomeworkEvaluation = async (homeworkId, studentId, evalData) => {
    try {
      await updateDoc(doc(db, 'homework', homeworkId), {
        [`submissions.${studentId}`]: {
          ...evalData,
          updated_at: new Date().toISOString()
        }
      });
      showToast(`Homework status updated to "${evalData.status}"!`);
      return { success: true };
    } catch (err) {
      showToast(`Homework update error: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 7. Leave Requests
  const submitLeaveRequest = async (data) => {
    try {
      await addDoc(collection(db, 'leave_requests'), {
        ...data,
        status: 'Pending',
        created_at: new Date().toISOString()
      });
      showToast('Leave request submitted to Usthad.');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateLeaveStatus = async (id, status, teacherRemark = '', reviewedBy = '') => {
    try {
      await updateDoc(doc(db, 'leave_requests', id), {
        status,
        teacher_remark: teacherRemark || '',
        reviewed_by: reviewedBy || '',
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
      showToast(`Leave request ${status.toLowerCase()}.`);
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  // 8. Profile Photos & Class Assignments
  const updateTeacherPhoto = async (teacherId, photoBase64) => {
    try {
      await updateDoc(doc(db, 'teachers', teacherId), {
        photo_url: photoBase64,
        updated_at: new Date().toISOString()
      });
      showToast('Usthad profile photo updated!');
      return { success: true };
    } catch (err) {
      showToast(`Failed saving photo: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const addTeacherClass = async (teacherId, newClass) => {
    try {
      const targetTeacher = teachers.find(t => t.id === teacherId);
      const normClass = normalizeClassStr(newClass?.class_name);
      const normDiv = normalizeDivisionStr(newClass?.division);
      if (!normClass) {
        showToast('Please select a valid class.', 'error');
        return { success: false, error: 'Invalid class' };
      }

      const existingClasses = Array.isArray(targetTeacher?.classes) ? targetTeacher.classes : [];
      const alreadyAssigned = existingClasses.some(c =>
        isSameClassAndDivision(c?.class_name, c?.division, normClass, normDiv)
      );
      if (alreadyAssigned) {
        showToast(`${formatClassDivisionLabel(normClass, normDiv)} is already in your classes.`, 'error');
        return { success: false, alreadyExists: true };
      }

      const nextClasses = [...existingClasses, { class_name: normClass, division: normDiv }];
      await updateDoc(doc(db, 'teachers', teacherId), {
        classes: nextClasses,
        updated_at: new Date().toISOString()
      });
      showToast(`${formatClassDivisionLabel(normClass, normDiv)} added to your classes!`);
      return { success: true, classes: nextClasses, addedClass: { class_name: normClass, division: normDiv } };
    } catch (err) {
      console.error('Failed adding class to Usthad:', err);
      showToast(`Failed adding class: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const removeTeacherClass = async (teacherId, targetClass) => {
    try {
      const targetTeacher = teachers.find(t => t.id === teacherId);
      const normClass = normalizeClassStr(targetClass?.class_name);
      const normDiv = normalizeDivisionStr(targetClass?.division);
      if (!normClass) {
        return { success: false, error: 'Invalid class' };
      }

      const existingClasses = Array.isArray(targetTeacher?.classes) ? targetTeacher.classes : [];
      const nextClasses = existingClasses.filter(c =>
        !isSameClassAndDivision(c?.class_name, c?.division, normClass, normDiv)
      );

      await updateDoc(doc(db, 'teachers', teacherId), {
        classes: nextClasses,
        updated_at: new Date().toISOString()
      });
      showToast(`${formatClassDivisionLabel(normClass, normDiv)} removed from your classes.`);
      return {
        success: true,
        classes: nextClasses,
        removedClass: { class_name: normClass, division: normDiv }
      };
    } catch (err) {
      console.error('Failed removing class from Usthad:', err);
      showToast(`Failed removing class: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateStudentPhoto = async (studentId, photoBase64) => {
    try {
      await updateDoc(doc(db, 'students', studentId), {
        photo_url: photoBase64,
        updated_at: new Date().toISOString()
      });
      showToast('Student profile photo updated!');
      return { success: true };
    } catch (err) {
      showToast(`Failed saving photo: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 9. Teacher Check-In / Check-Out Sessions
  const recordTeacherCheckInOut = async ({ teacher_id, teacher_name, madrasa_code, date, type }) => {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      const nowIso = new Date().toISOString();
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const existing = teacherCheckIns.find(
        c => c.teacher_id === teacher_id && c.date === targetDate
      );

      if (type === 'check_in') {
        if (existing) {
          const prevSessions = Array.isArray(existing.sessions) ? existing.sessions : [];
          const nextSessions = [...prevSessions, { check_in: nowTime, check_in_iso: nowIso, check_out: null }];
          await updateDoc(doc(db, 'teacher_checkins', existing.id), {
            status: 'Checked In',
            last_check_in: nowTime,
            sessions: nextSessions,
            updated_at: nowIso
          });
        } else {
          await addDoc(collection(db, 'teacher_checkins'), {
            teacher_id,
            teacher_name,
            madrasa_code,
            date: targetDate,
            status: 'Checked In',
            first_check_in: nowTime,
            last_check_in: nowTime,
            sessions: [{ check_in: nowTime, check_in_iso: nowIso, check_out: null }],
            created_at: nowIso,
            updated_at: nowIso
          });
        }
        showToast(`Checked In at ${nowTime}!`);
      } else {
        if (existing) {
          const prevSessions = Array.isArray(existing.sessions) ? [...existing.sessions] : [];
          if (prevSessions.length > 0 && !prevSessions[prevSessions.length - 1].check_out) {
            prevSessions[prevSessions.length - 1] = {
              ...prevSessions[prevSessions.length - 1],
              check_out: nowTime,
              check_out_iso: nowIso
            };
          } else {
            prevSessions.push({ check_in: existing.last_check_in || nowTime, check_out: nowTime, check_out_iso: nowIso });
          }
          await updateDoc(doc(db, 'teacher_checkins', existing.id), {
            status: 'Checked Out',
            last_check_out: nowTime,
            sessions: prevSessions,
            updated_at: nowIso
          });
        }
        showToast(`Checked Out at ${nowTime}.`);
      }
      return { success: true };
    } catch (err) {
      showToast(`Check-In error: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 10. Class Diary Broadcast
  const addDiaryEntry = async (data) => {
    try {
      await addDoc(collection(db, 'diary_entries'), {
        ...data,
        created_at: new Date().toISOString()
      });
      showToast(
        data.target_type === 'students'
          ? `Diary note sent to ${data.target_student_ids?.length || 0} student(s)!`
          : 'Class Diary posted!'
      );
      return { success: true };
    } catch (err) {
      showToast(`Failed posting diary: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const deleteDiaryEntry = async (id) => {
    try {
      await deleteDoc(doc(db, 'diary_entries', id));
      showToast('Diary entry deleted.');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  // 11. Exams & Class Tests
  const createExam = async (data) => {
    try {
      const docRef = await addDoc(collection(db, 'exams'), {
        ...data,
        marks: data.marks || {},
        published: data.published !== false,
        created_at: new Date().toISOString()
      });
      showToast(`${data.type === 'class_test' ? 'Class Test' : 'Exam'} "${data.title}" created!`);
      return { success: true, id: docRef.id };
    } catch (err) {
      showToast(`Failed creating assessment: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateExamMarks = async (examId, marksMap, extraUpdates = {}) => {
    try {
      await updateDoc(doc(db, 'exams', examId), {
        marks: marksMap,
        ...extraUpdates,
        updated_at: new Date().toISOString()
      });
      showToast('Marks saved and synced to Student Portals!');
      return { success: true };
    } catch (err) {
      showToast(`Failed saving marks: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateExamStatus = async (examId, workflowStatus) => {
    try {
      await updateDoc(doc(db, 'exams', examId), {
        workflow_status: workflowStatus,
        published: workflowStatus === 'Published',
        updated_at: new Date().toISOString()
      });
      showToast(`Exam status updated to "${workflowStatus}".`);
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const deleteExam = async (examId) => {
    try {
      await deleteDoc(doc(db, 'exams', examId));
      showToast('Assessment removed.');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  // 12. Notifications & Broadcast Announcements
  const addAnnouncement = async (data) => {
    try {
      const docRef = await addDoc(collection(db, 'announcements'), {
        ...data,
        created_at: new Date().toISOString()
      });
      showToast('Notice published successfully!');
      return { success: true, id: docRef.id };
    } catch (err) {
      showToast(`Failed sending notice: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  const deleteAnnouncement = async (id) => {
    try {
      await deleteDoc(doc(db, 'announcements', id));
      showToast('Notice removed.');
      return { success: true };
    } catch (err) {
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  // 10. Fees Management
  const createFee = async (data) => {
    try {
      const docRef = await addDoc(collection(db, 'fees'), {
        ...data,
        amount: Number(data.amount) || 0,
        payments: data.payments || {},
        created_at: new Date().toISOString()
      });
      showToast(`Fee installment "${data.title}" created successfully!`);
      return { success: true, id: docRef.id };
    } catch (err) {
      console.error('Error creating fee:', err);
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const updateFeePayment = async (feeId, studentId, paymentData) => {
    try {
      const feeRef = doc(db, 'fees', feeId);
      await updateDoc(feeRef, {
        [`payments.${studentId}`]: {
          ...paymentData,
          updated_at: new Date().toISOString()
        }
      });
      showToast(paymentData.status === 'Paid' ? 'Fee marked as Paid!' : 'Fee payment marked as Pending.');
      return { success: true };
    } catch (err) {
      console.error('Error updating fee payment:', err);
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  const deleteFee = async (feeId) => {
    try {
      await deleteDoc(doc(db, 'fees', feeId));
      showToast('Fee installment removed.');
      return { success: true };
    } catch (err) {
      console.error('Error deleting fee:', err);
      showToast(err.message, 'error');
      return { success: false, error: err.message };
    }
  };

  return (
    <DataContext.Provider
      value={{
        madrasas,
        teachers,
        students,
        attendance,
        ibadahRecords,
        homework,
        leaveRequests,
        announcements,
        fees,
        teacherCheckIns,
        diaryEntries,
        exams,
        loading,
        dataLoaded,
        syncStatus,
        toastMessage,
        showToast,
        // Actions
        addMadrasa,
        updateMadrasa,
        updateMadrasaCode,
        deleteMadrasa,
        registerUsthad,
        approveUsthad,
        rejectUsthad,
        removeTeacher,
        updateTeacherPhoto,
        addTeacherClass,
        removeTeacherClass,
        registerStudent,
        approveStudent,
        rejectStudent,
        removeStudent,
        updateStudentPhoto,
        markAttendance,
        recordIbadah,
        addHomework,
        updateHomeworkEvaluation,
        submitLeaveRequest,
        updateLeaveStatus,
        recordTeacherCheckInOut,
        addDiaryEntry,
        deleteDiaryEntry,
        createExam,
        updateExamMarks,
        updateExamStatus,
        deleteExam,
        addAnnouncement,
        deleteAnnouncement,
        createFee,
        updateFeePayment,
        deleteFee
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
