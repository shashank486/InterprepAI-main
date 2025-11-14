
import React, { createContext, useState, useContext, ReactNode, useEffect } from 'react';
import type { User, ResumeData, CareerRoadmap, InterviewSession, UserProfile, RecruiterProfile, RecruiterSettings, Assessment, AssessmentResult } from '../types';
import { MOCK_USERS, MOCK_ASSESSMENTS, MOCK_ASSESSMENT_RESULTS, MOCK_CANDIDATE_DATA } from '../utils/mockData';

type Theme = 'light' | 'dark';

interface AppContextType {
  user: User | null;
  resumeData: ResumeData | null;
  careerRoadmap: CareerRoadmap | null;
  interviewHistory: InterviewSession[];
  userProfile: UserProfile | null;
  recruiterProfile: RecruiterProfile | null;
  recruiterSettings: RecruiterSettings | null;
  assessments: Assessment[];
  assessmentResults: AssessmentResult[];
  isLoading: boolean;
  error: string | null;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  signup: (userData: Omit<User, 'role' | 'password'> & { password: string; company?: string }, role: 'candidate' | 'recruiter') => Promise<void>;
  login: (credentials: Pick<User, 'email' | 'password'>) => Promise<void>;
  logout: () => void;
  deleteCurrentUserAccount: () => void;
  setResumeData: (data: ResumeData | null) => void;
  setCareerRoadmap: (roadmap: CareerRoadmap | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addInterviewSession: (session: InterviewSession) => void;
  updateUserProfile: (profile: UserProfile) => void;
  updateRecruiterProfile: (profile: RecruiterProfile) => void;
  updateRecruiterSettings: (settings: RecruiterSettings) => void;
  createAssessment: (assessmentData: Omit<Assessment, 'id' | 'createdAt' | 'createdBy'>) => void;
  addAssessmentResult: (resultData: Omit<AssessmentResult, 'id' | 'completedAt'>) => void;
  deleteAssessment: (assessmentId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

// --- LocalStorage Persistence Layer ---

const loadFromStorage = <T,>(key: string, defaultValue: T): T => {
    try {
        const item = window.localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
        console.error(`Error reading from localStorage key “${key}”:`, error);
        return defaultValue;
    }
};

const saveToStorage = (key: string, value: any) => {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.error(`Error writing to localStorage key “${key}”:`, error);
    }
};

const mapToJson = (map: Map<any, any>) => Array.from(map.entries());
const jsonToMap = (jsonArr: [any, any][]) => new Map(jsonArr);

// Initialize DBs from localStorage or mock data
let usersDB = loadFromStorage<User[]>('usersDB', MOCK_USERS);
let assessmentsDB = loadFromStorage<Assessment[]>('assessmentsDB', MOCK_ASSESSMENTS);
let assessmentResultsDB = loadFromStorage<AssessmentResult[]>('assessmentResultsDB', MOCK_ASSESSMENT_RESULTS);
let candidateDataDB = jsonToMap(loadFromStorage('candidateDataDB', mapToJson(MOCK_CANDIDATE_DATA)));
let recruiterDataDB = jsonToMap(loadFromStorage('recruiterDataDB', []));


// Save initial state to localStorage if it wasn't there
if (!window.localStorage.getItem('usersDB')) {
    saveToStorage('usersDB', usersDB);
    saveToStorage('assessmentsDB', assessmentsDB);
    saveToStorage('assessmentResultsDB', assessmentResultsDB);
    saveToStorage('candidateDataDB', mapToJson(candidateDataDB));
    saveToStorage('recruiterDataDB', mapToJson(recruiterDataDB));
}

// --- AppProvider Component ---

const defaultRecruiterSettings: RecruiterSettings = {
    emailNotifications: true,
    assessmentReminders: true,
    weeklyReports: false,
    autoReject: false,
    passingScore: 70,
    timeLimit: 60,
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [resumeData, setResumeData] = useState<ResumeData | null>(null);
  const [careerRoadmap, setCareerRoadmap] = useState<CareerRoadmap | null>(null);
  const [interviewHistory, setInterviewHistory] = useState<InterviewSession[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [recruiterProfile, setRecruiterProfile] = useState<RecruiterProfile | null>(null);
  const [recruiterSettings, setRecruiterSettings] = useState<RecruiterSettings | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [assessmentResults, setAssessmentResults] = useState<AssessmentResult[]>([]);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [theme, setThemeState] = useState<Theme>(() => {
    const storedTheme = localStorage.getItem('theme') as Theme | null;
    if (storedTheme) return storedTheme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  useEffect(() => {
    localStorage.setItem('theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const clearState = () => {
    setUser(null);
    setResumeData(null);
    setCareerRoadmap(null);
    setInterviewHistory([]);
    setUserProfile(null);
    setRecruiterProfile(null);
    setRecruiterSettings(null);
    setAssessments([]);
    setAssessmentResults([]);
    setError(null);
  };

  const signup = async (userData: Omit<User, 'role' | 'password'> & {password: string, company?: string}, role: 'candidate' | 'recruiter') => {
    return new Promise<void>((resolve, reject) => {
        setTimeout(() => {
            if (usersDB.find(u => u.email === userData.email)) {
                reject(new Error("User with this email already exists."));
                return;
            }
            const newUser: User = { name: userData.name, email: userData.email, password: userData.password, role };
            usersDB.push(newUser);
            saveToStorage('usersDB', usersDB);

            if (role === 'recruiter') {
                 const newRecruiterProfile: RecruiterProfile = {
                    fullName: userData.name,
                    email: userData.email,
                    company: userData.company || 'Not specified',
                };
                recruiterDataDB.set(userData.email, {
                    recruiterProfile: newRecruiterProfile,
                    recruiterSettings: defaultRecruiterSettings,
                });
                saveToStorage('recruiterDataDB', mapToJson(recruiterDataDB));
            }

            login({ email: newUser.email, password: newUser.password! }).then(resolve).catch(reject);
        }, 500);
    });
  };

  const login = async (credentials: Pick<User, 'email' | 'password'>) => {
    setLoading(true);
    return new Promise<void>((resolve, reject) => {
        setTimeout(() => {
            const foundUser = usersDB.find(u => u.email === credentials.email && u.password === credentials.password);
            
            if (foundUser) {
                const { password, ...userToSet } = foundUser;
                setUser(userToSet);
                setAssessments(assessmentsDB);
                setAssessmentResults(assessmentResultsDB);

                if (foundUser.role === 'candidate') {
                    const data = candidateDataDB.get(foundUser.email) || {
                        resumeData: null, careerRoadmap: null, interviewHistory: [], 
                        userProfile: { 
                            fullName: foundUser.name, email: foundUser.email, linkedinUrl: '', skills: [], languages: [], 
                            profilePhotoUrl: `https://api.dicebear.com/8.x/initials/svg?seed=${foundUser.name}`, resumeText: ''
                        }
                    };
                    setResumeData(data.resumeData);
                    setCareerRoadmap(data.careerRoadmap);
                    setInterviewHistory(data.interviewHistory);
                    setUserProfile(data.userProfile);
                } else if (foundUser.role === 'recruiter') {
                    const data = recruiterDataDB.get(foundUser.email);
                    if (data) {
                        setRecruiterProfile(data.recruiterProfile);
                        setRecruiterSettings(data.recruiterSettings);
                    } else {
                        // Fallback for mock recruiters without persisted data
                        setRecruiterProfile({ fullName: foundUser.name, email: foundUser.email, company: 'AI Corp' });
                        setRecruiterSettings(defaultRecruiterSettings);
                    }
                }
                setError(null);
                resolve();
            } else {
                reject(new Error("Invalid email or password."));
            }
            setLoading(false);
        }, 1000);
    });
  };

  const logout = () => {
    clearState();
  };

  const deleteCurrentUserAccount = () => {
    if (!user) return;
    usersDB = usersDB.filter(u => u.email !== user.email);
    saveToStorage('usersDB', usersDB);
    if (user.role === 'recruiter') {
        assessmentsDB = assessmentsDB.filter(a => a.createdBy !== user.email);
        saveToStorage('assessmentsDB', assessmentsDB);
        recruiterDataDB.delete(user.email);
        saveToStorage('recruiterDataDB', mapToJson(recruiterDataDB));
    }
    candidateDataDB.delete(user.email);
    saveToStorage('candidateDataDB', mapToJson(candidateDataDB));
    logout();
  };
  
  const addInterviewSession = (session: InterviewSession) => {
    if (!user) return;
    setInterviewHistory(prev => [session, ...prev]);
    const currentUserData = candidateDataDB.get(user.email);
    if (currentUserData) {
        const updatedHistory = [session, ...currentUserData.interviewHistory];
        candidateDataDB.set(user.email, { ...currentUserData, interviewHistory: updatedHistory });
        saveToStorage('candidateDataDB', mapToJson(candidateDataDB));
    }
  };

  const updateUserProfile = (profile: UserProfile) => {
    setUserProfile(profile);
    if (user) {
        const currentUserData = candidateDataDB.get(user.email);
        if (currentUserData) {
            candidateDataDB.set(user.email, { ...currentUserData, userProfile: profile });
            saveToStorage('candidateDataDB', mapToJson(candidateDataDB));
        }
    }
  };
  
  const updateRecruiterProfile = (profile: RecruiterProfile) => {
    setRecruiterProfile(profile);
    if (user && user.role === 'recruiter') {
        const currentData = recruiterDataDB.get(user.email);
        if (currentData) {
            recruiterDataDB.set(user.email, { ...currentData, recruiterProfile: profile });
            saveToStorage('recruiterDataDB', mapToJson(recruiterDataDB));
        }
    }
  };
  
  const updateRecruiterSettings = (settings: RecruiterSettings) => {
    setRecruiterSettings(settings);
    if (user && user.role === 'recruiter') {
        const currentData = recruiterDataDB.get(user.email);
        if (currentData) {
            recruiterDataDB.set(user.email, { ...currentData, recruiterSettings: settings });
            saveToStorage('recruiterDataDB', mapToJson(recruiterDataDB));
        }
    }
  };

  const updateResumeData = (data: ResumeData | null) => {
    setResumeData(data);
    if (user) {
        const currentUserData = candidateDataDB.get(user.email);
        if (currentUserData) {
            candidateDataDB.set(user.email, { ...currentUserData, resumeData: data });
            saveToStorage('candidateDataDB', mapToJson(candidateDataDB));
        }
    }
  };

  const updateCareerRoadmap = (roadmap: CareerRoadmap | null) => {
    setCareerRoadmap(roadmap);
    if (user) {
        const currentUserData = candidateDataDB.get(user.email);
        if (currentUserData) {
            candidateDataDB.set(user.email, { ...currentUserData, careerRoadmap: roadmap });
            saveToStorage('candidateDataDB', mapToJson(candidateDataDB));
        }
    }
  };

  const createAssessment = (assessmentData: Omit<Assessment, 'id' | 'createdAt' | 'createdBy'>) => {
      if (!user || user.role !== 'recruiter') throw new Error("Only recruiters can create assessments.");
      const newAssessment: Assessment = {
          ...assessmentData,
          id: `asmt_${Date.now()}`,
          createdAt: new Date().toISOString(),
          createdBy: user.email,
      };
      // FIX: Use an immutable pattern to prevent state mutation bugs that cause duplicates.
      // Create a new array with the new assessment.
      const updatedAssessments = [...assessments, newAssessment];
      // Update the mock database and persist to storage.
      assessmentsDB = updatedAssessments;
      saveToStorage('assessmentsDB', assessmentsDB);
      // Update the React state with the new array.
      setAssessments(updatedAssessments);
  };
  
  const addAssessmentResult = (resultData: Omit<AssessmentResult, 'id' | 'completedAt'>) => {
      const newResult: AssessmentResult = {
          ...resultData,
          id: `res_${Date.now()}`,
          completedAt: new Date().toISOString(),
      };
      assessmentResultsDB.push(newResult);
      saveToStorage('assessmentResultsDB', assessmentResultsDB);
      setAssessmentResults(prev => [...prev, newResult]);
  };

  const deleteAssessment = (assessmentId: string) => {
      assessmentsDB = assessmentsDB.filter(a => a.id !== assessmentId);
      saveToStorage('assessmentsDB', assessmentsDB);
      assessmentResultsDB = assessmentResultsDB.filter(r => r.assessmentId !== assessmentId);
      saveToStorage('assessmentResultsDB', assessmentResultsDB);
      
      setAssessments(prev => prev.filter(a => a.id !== assessmentId));
      setAssessmentResults(prev => prev.filter(r => r.assessmentId !== assessmentId));
  };

  const value = {
    user,
    resumeData,
    careerRoadmap,
    interviewHistory,
    userProfile,
    recruiterProfile,
    recruiterSettings,
    assessments,
    assessmentResults,
    isLoading,
    error,
    theme,
    setTheme,
    signup,
    login,
    logout,
    deleteCurrentUserAccount,
    setResumeData: updateResumeData,
    setCareerRoadmap: updateCareerRoadmap,
    setLoading,
    setError,
    addInterviewSession,
    updateUserProfile,
    updateRecruiterProfile,
    updateRecruiterSettings,
    createAssessment,
    addAssessmentResult,
    deleteAssessment
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = (): AppContextType => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
