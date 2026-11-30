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

  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState('connecting'); // connecting, synced, error
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type, id: Date.now() });
    setTimeout(() => {
      setToastMessage(prev => (prev?.message === message ? null : prev));
    }, 4000);
  };

  // Seed sample data ONLY if the madrasas collection is completely empty
  const checkAndSeedData = async () => {
    try {
      const madrasasSnap = await getDocs(collection(db, 'madrasas'));
      if (madrasasSnap.empty) {
        console.log('[SMART ROOM] Madrasas collection empty. Initializing clean initial seed data...');

        // 1. Madrasa SKZ7714
        const madrasa1Ref = doc(db, 'madrasas', 'SKZ7714');
        await setDoc(madrasa1Ref, {
          code: 'SKZ7714',
          name: 'Darul Huda Islamic Academy',
          district: 'Malappuram',
          sadar_name: 'Sayyid Munavvar Ali Shihab',
          phone: '+91 98460 12345',
          plan: 'Premium Enterprise',
          expiry_date: '2027-12-31',
          student_limit: 500,
          teacher_limit: 30,
          admin_username: 'admin_skz',
          admin_password: 'admin123',
          status: 'Active',
          fee_collection_rate: 92,
          created_at: new Date().toISOString()
        });

        // 2. Madrasa KNR5521
        const madrasa2Ref = doc(db, 'madrasas', 'KNR5521');
        await setDoc(madrasa2Ref, {
          code: 'KNR5521',
          name: 'Markaz Higher Sharia Academy',
          district: 'Kozhikode',
          sadar_name: 'Usthad K.V. Hamza Musliyar',
          phone: '+91 98471 67890',
          plan: 'Standard Growth',
          expiry_date: '2026-11-15',
          student_limit: 350,
          teacher_limit: 20,
          admin_username: 'admin_knr',
          admin_password: 'admin123',
          status: 'Active',
          fee_collection_rate: 88,
          created_at: new Date().toISOString()
        });

        // 3. Teachers for SKZ7714
        const t1Ref = doc(db, 'teachers', 'TCH_SKZ_01');
        await setDoc(t1Ref, {
          madrasa_code: 'SKZ7714',
          name: 'Usthad Abdul Rasheed Al-Qasimi',
          father_name: 'Muhammad Musliyar',
          phone: '+91 94471 22334',
          classes: [
            { class_name: 'Class 5', division: 'A' },
            { class_name: 'Class 6', division: 'A' }
          ],
          approvalStatus: 'Approved',
          status: 'Active',
          created_at: new Date().toISOString()
        });

        const t2Ref = doc(db, 'teachers', 'TCH_SKZ_02');
        await setDoc(t2Ref, {
          madrasa_code: 'SKZ7714',
          name: 'Usthad Sayyid Zainul Abideen',
          father_name: 'Sayyid Umar Ali',
          phone: '+91 94472 99887',
          classes: [
            { class_name: 'Class 7', division: 'B' }
          ],
          approvalStatus: 'Approved',
          status: 'Active',
          created_at: new Date().toISOString()
        });

        // Pending Usthad to demonstrate Sadar Usthad approval queue
        const tPendingRef = doc(db, 'teachers', 'TCH_SKZ_PENDING');
        await setDoc(tPendingRef, {
          madrasa_code: 'SKZ7714',
          name: 'Usthad Faisal Ahsani',
          father_name: 'Sulaiman Haji',
          phone: '+91 98463 33445',
          classes: [
            { class_name: 'Class 4', division: 'A' }
          ],
          approvalStatus: 'Pending',
          status: 'Pending',
          created_at: new Date().toISOString()
        });

        // 4. Students for Class 5 Division A (SKZ7714)
        // Strict boys then girls sorting
        const sampleStudents = [
          {
            id: 'STU_SKZ_001',
            madrasa_code: 'SKZ7714',
            name: 'Ahmad Bilal',
            parent_name: 'Bilal Haji',
            phone: '+91 98470 11111',
            gender: 'Boy',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 1,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Approved',
            status: 'Active',
            created_at: new Date().toISOString()
          },
          {
            id: 'STU_SKZ_002',
            madrasa_code: 'SKZ7714',
            name: 'Muhammad Fayiz',
            parent_name: 'Abdul Majeed',
            phone: '+91 98470 22222',
            gender: 'Boy',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 2,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Approved',
            status: 'Active',
            created_at: new Date().toISOString()
          },
          {
            id: 'STU_SKZ_003',
            madrasa_code: 'SKZ7714',
            name: 'Zainul Abid',
            parent_name: 'Hassan Kutty',
            phone: '+91 98470 55555',
            gender: 'Boy',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 3,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Approved',
            status: 'Active',
            created_at: new Date().toISOString()
          },
          {
            id: 'STU_SKZ_004',
            madrasa_code: 'SKZ7714',
            name: 'Amina Fathima',
            parent_name: 'Shamsudheen',
            phone: '+91 98470 33333',
            gender: 'Girl',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 1,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Approved',
            status: 'Active',
            created_at: new Date().toISOString()
          },
          {
            id: 'STU_SKZ_005',
            madrasa_code: 'SKZ7714',
            name: 'Mariyam Najiya',
            parent_name: 'Ibrahim Kutty',
            phone: '+91 98470 44444',
            gender: 'Girl',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 2,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Approved',
            status: 'Active',
            created_at: new Date().toISOString()
          },
          {
            id: 'STU_SKZ_006',
            madrasa_code: 'SKZ7714',
            name: 'Ayisha Rida',
            parent_name: 'Ali Akbar',
            phone: '+91 98470 66666',
            gender: 'Girl',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 3,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Approved',
            status: 'Active',
            created_at: new Date().toISOString()
          },
          // Pending student waiting for Usthad to accept
          {
            id: 'STU_SKZ_PENDING_01',
            madrasa_code: 'SKZ7714',
            name: 'Salmanul Faris',
            parent_name: 'Musthafa K.',
            phone: '+91 98470 77777',
            gender: 'Boy',
            class_name: 'Class 5',
            division: 'A',
            roll_number: 4,
            usthad_id: 'TCH_SKZ_01',
            approvalStatus: 'Pending Usthad Approval',
            status: 'Pending',
            created_at: new Date().toISOString()
          }
        ];

        for (const s of sampleStudents) {
          await setDoc(doc(db, 'students', s.id), s);
        }

        // 5. Today's Date in YYYY-MM-DD
        const todayStr = new Date().toISOString().split('T')[0];

        // Seed sample attendance for today
        const sampleAttendance = [
          { student_id: 'STU_SKZ_001', madrasa_code: 'SKZ7714', class_name: 'Class 5', division: 'A', date: todayStr, status: 'Present' },
          { student_id: 'STU_SKZ_002', madrasa_code: 'SKZ7714', class_name: 'Class 5', division: 'A', date: todayStr, status: 'Present' },
          { student_id: 'STU_SKZ_003', madrasa_code: 'SKZ7714', class_name: 'Class 5', division: 'A', date: todayStr, status: 'Absent' },
          { student_id: 'STU_SKZ_004', madrasa_code: 'SKZ7714', class_name: 'Class 5', division: 'A', date: todayStr, status: 'Present' },
          { student_id: 'STU_SKZ_005', madrasa_code: 'SKZ7714', class_name: 'Class 5', division: 'A', date: todayStr, status: 'Present' },
          { student_id: 'STU_SKZ_006', madrasa_code: 'SKZ7714', class_name: 'Class 5', division: 'A', date: todayStr, status: 'Present' }
        ];

        for (const att of sampleAttendance) {
          await addDoc(collection(db, 'attendance'), att);
        }

        // 6. Ibadah Records for today
        const sampleIbadah = [
          {
            student_id: 'STU_SKZ_001',
            madrasa_code: 'SKZ7714',
            date: todayStr,
            fajr: true,
            dhuhr: true,
            asr: true,
            maghrib: true,
            isha: true,
            quran_pages: 6,
            azkar: true,
            score: 98,
            streak: 14,
            submitted: true
          },
          {
            student_id: 'STU_SKZ_004',
            madrasa_code: 'SKZ7714',
            date: todayStr,
            fajr: true,
            dhuhr: true,
            asr: true,
            maghrib: true,
            isha: false,
            quran_pages: 4,
            azkar: true,
            score: 86,
            streak: 9,
            submitted: true
          }
        ];

        for (const ib of sampleIbadah) {
          await addDoc(collection(db, 'ibadah_records'), ib);
        }

        // 7. Homework
        const hwRef = doc(db, 'homework', 'HW_SKZ_01');
        await setDoc(hwRef, {
          madrasa_code: 'SKZ7714',
          class_name: 'Class 5',
          division: 'A',
          usthad_id: 'TCH_SKZ_01',
          title: 'Surah Al-Mulk Verses 1-10 Hifz',
          subject: 'Hifz & Tajweed',
          description: 'Recite with proper Makharij and learn word meanings of verses 1 to 5.',
          due_date: 'Tomorrow morning 7:30 AM',
          status: 'Active',
          submissions_count: 5,
          total_count: 6,
          created_at: new Date().toISOString()
        });

        // 8. Leave requests
        const leaveRef = doc(db, 'leave_requests', 'LR_SKZ_01');
        await setDoc(leaveRef, {
          madrasa_code: 'SKZ7714',
          student_id: 'STU_SKZ_003',
          student_name: 'Zainul Abid',
          class_name: 'Class 5',
          division: 'A',
          reason: 'Family function in hometown (2 days leave)',
          start_date: todayStr,
          end_date: todayStr,
          status: 'Pending',
          created_at: new Date().toISOString()
        });

        // 9. Announcements
        const annRef = doc(db, 'announcements', 'ANN_01');
        await setDoc(annRef, {
          madrasa_code: 'ALL',
          title: 'SMART ROOM Cloud Sync Active',
          message: 'Welcome to SMART ROOM. Real-time Cloud Firestore synchronization is active across all devices.',
          priority: 'High',
          created_at: new Date().toISOString()
        });

        console.log('[SMART ROOM] Initial seed complete.');
      } else {
        console.log('[SMART ROOM] Madrasas already present in Firestore. Skipping seed.');
      }
    } catch (err) {
      console.error('[SMART ROOM] Seed error:', err);
    }
  };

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
          }, (err) => {
            console.error('Firestore madrasas listener error:', err);
            setSyncStatus('error');
          })
        );

        // 2. Teachers
        unsubs.push(
          onSnapshot(collection(db, 'teachers'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setTeachers(list);
          })
        );

        // 3. Students
        unsubs.push(
          onSnapshot(collection(db, 'students'), (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setStudents(list);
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
      await deleteDoc(doc(db, 'madrasas', id));
      showToast('Madrasa removed.');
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
      // Find matching Usthad for this Madrasa, Class, and Division
      const assignedTeacher = teachers.find(t => 
        t.madrasa_code === data.madrasa_code &&
        t.approvalStatus === 'Approved' &&
        t.classes?.some(c => 
          c.class_name.toLowerCase() === data.class_name.toLowerCase() &&
          (c.division || 'None').toLowerCase() === (data.division || 'None').toLowerCase()
        )
      );

      const studentData = {
        ...data,
        roll_number: Number(data.roll_number) || 1,
        usthad_id: assignedTeacher ? assignedTeacher.id : null,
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
        loading,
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
        updateLeaveStatus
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
