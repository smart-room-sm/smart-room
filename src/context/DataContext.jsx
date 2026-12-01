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
  getDocs
} from '../lib/firebase';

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

        // 2. Teachers - deduplicated & non-removed
        unsubs.push(
          onSnapshot(collection(db, 'teachers'), (snapshot) => {
            const docMap = new Map();
            snapshot.docs.forEach(docSnap => {
              const data = docSnap.data();
              if (data && data.status !== 'Removed') {
                docMap.set(docSnap.id, { id: docSnap.id, ...data });
              }
            });
            setTeachers(Array.from(docMap.values()));
            setDataLoaded(prev => ({ ...prev, teachers: true }));
          }, (err) => {
            console.error('Firestore teachers listener error:', err);
            setDataLoaded(prev => ({ ...prev, teachers: true }));
          })
        );

        // 3. Students - deduplicated & non-removed
        unsubs.push(
          onSnapshot(collection(db, 'students'), (snapshot) => {
            const docMap = new Map();
            snapshot.docs.forEach(docSnap => {
              const data = docSnap.data();
              if (data && data.status !== 'Removed') {
                docMap.set(docSnap.id, { id: docSnap.id, ...data });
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

  const deleteMadrasa = async (id) => {
    try {
      const targetMadrasa = madrasas.find(m => m.id === id || m.code === id);
      const targetCode = targetMadrasa?.code || id;
      const targetId = targetMadrasa?.id || id;

      // 1. Delete madrasa document
      await deleteDoc(doc(db, 'madrasas', targetId));

      // 2. Cascade delete all associated students, teachers, attendance, homework, leave_requests, ibadah_records
      const collectionsToClean = ['students', 'teachers', 'attendance', 'homework', 'leave_requests', 'ibadah_records'];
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
        status: 'Pending',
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
        status: 'Active',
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
        status: 'Inactive'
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
      await deleteDoc(doc(db, 'teachers', teacherId));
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
      const dataClassNum = (data.class_name || '').replace(/^Class\s*/i, '').trim().toLowerCase();
      const sDiv = (data.division || 'None').trim().toLowerCase();

      // Find matching Usthad for this Madrasa, Class, and Division
      const assignedTeacher = teachers.find(t => 
        t.madrasa_code === data.madrasa_code &&
        (t.approvalStatus === 'Approved' || t.status === 'Active') &&
        t.classes?.some(c => {
          const cNum = (c.class_name || '').replace(/^Class\s*/i, '').trim().toLowerCase();
          const matchClass = cNum === dataClassNum || (c.class_name || '').trim().toLowerCase() === (data.class_name || '').trim().toLowerCase();
          const cDiv = (c.division || 'None').trim().toLowerCase();
          return matchClass && (sDiv === cDiv || (cDiv === 'none' && (sDiv === '' || sDiv === 'none')));
        })
      ) || (data.usthad_id ? teachers.find(t => t.id === data.usthad_id) : null);

      const studentData = {
        ...data,
        roll_number: Number(data.roll_number) || 1,
        usthad_id: assignedTeacher ? assignedTeacher.id : (data.usthad_id || null),
        approvalStatus: 'Pending Usthad Approval',
        status: 'Pending',
        created_at: new Date().toISOString()
      };

      const docRef = await addDoc(collection(db, 'students'), studentData);
      showToast('Student registered! Sent to Class Usthad for approval.');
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
        status: 'Active',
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
        status: 'Inactive'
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
      await deleteDoc(doc(db, 'students', studentId));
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
      // records is array of { student_id, madrasa_code, class_name, division, date, status }
      for (const rec of records) {
        // Check if record exists for this student on this date
        const existing = attendance.find(a => 
          a.student_id === rec.student_id && 
          a.date === rec.date
        );

        if (existing) {
          await updateDoc(doc(db, 'attendance', existing.id), {
            status: rec.status,
            updated_at: new Date().toISOString()
          });
        } else {
          await addDoc(collection(db, 'attendance'), {
            ...rec,
            created_at: new Date().toISOString()
          });
        }
      }
      showToast('Attendance recorded and synchronized in real time!');
      return { success: true };
    } catch (err) {
      showToast(`Attendance save error: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 5. Ibadah
  const recordIbadah = async (record) => {
    try {
      // Check existing
      const existing = ibadahRecords.find(ib => 
        ib.student_id === record.student_id && 
        ib.date === record.date
      );

      // calculate score / completion
      let prayerCount = 0;
      if (record.fajr) prayerCount++;
      if (record.dhuhr) prayerCount++;
      if (record.asr) prayerCount++;
      if (record.maghrib) prayerCount++;
      if (record.isha) prayerCount++;

      const completionRate = Math.round((prayerCount / 5) * 100);
      const score = Math.min(100, (prayerCount * 18) + (record.quran_pages ? Number(record.quran_pages) * 2 : 0) + (record.azkar ? 10 : 0));

      const payload = {
        ...record,
        completion_rate: completionRate,
        score,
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
      showToast('Ibadah report updated successfully!');
      return { success: true };
    } catch (err) {
      showToast(`Ibadah save error: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  };

  // 6. Homework
  const addHomework = async (data) => {
    try {
      await addDoc(collection(db, 'homework'), {
        ...data,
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

  const updateLeaveStatus = async (id, status) => {
    try {
      await updateDoc(doc(db, 'leave_requests', id), {
        status,
        updated_at: new Date().toISOString()
      });
      showToast(`Leave request ${status.toLowerCase()}.`);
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
        loading,
        dataLoaded,
        syncStatus,
        toastMessage,
        showToast,
        // Actions
        addMadrasa,
        updateMadrasa,
        deleteMadrasa,
        registerUsthad,
        approveUsthad,
        rejectUsthad,
        removeTeacher,
        registerStudent,
        approveStudent,
        rejectStudent,
        removeStudent,
        markAttendance,
        recordIbadah,
        addHomework,
        submitLeaveRequest,
        updateLeaveStatus,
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
