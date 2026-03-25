import React, { useState, useMemo, useEffect } from 'react';
import { addDays, format, subDays, eachDayOfInterval, isSameDay, parseISO, isWeekend, isWithinInterval } from 'date-fns';
import { Plus, Calendar, Save, X, Users, BarChart3, LogOut, Mail, Lock, User as UserIcon, Building2, ArrowLeft, Edit, FolderKanban, Link as LinkIcon, Settings, LayoutDashboard, GripHorizontal, ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

// --- TYPES ---
type User = {
  id: string;
  name: string;
  username: string;
  password?: string;
  email: string;
  role: 'Admin' | 'PIC';
};

type Project = {
  id: string;
  name: string;
  buildingType: string;
  floorArea: number;
  projectType: string;
  location: string;
  concern: string;
  picName: string;
  documentLink?: string;
  status?: 'Planning' | 'Active' | 'Completed';
};

type StageType = 'FS' | 'Tender' | 'Basic DSN' | 'Detail DSN' | 'Pre-Construction' | 'Construction';

type Stage = {
  id: string;
  projectId: string;
  type: StageType;
  startDate: string;
  endDate: string;
  color?: string;
};

type Milestone = {
  id: string;
  projectId: string;
  date: string;
  endDate?: string;
  isPin?: boolean;
  title: string;
  rowId?: string;
};

type TaskRow = {
  id: string;
  projectId: string;
  title: string;
};

// --- CONSTANTS ---
const STAGE_COLORS: Record<string, string> = {
  'FS': 'rgba(167, 243, 208, 0.8)', // Light Green
  'Tender': 'rgba(52, 211, 153, 0.8)', // Green
  'Basic DSN': 'rgba(191, 219, 254, 0.8)', // Light Blue
  'Detail DSN': 'rgba(96, 165, 250, 0.8)', // Blue
  'Pre-Construction': 'rgba(254, 215, 170, 0.8)', // Light Orange
  'Construction': 'rgba(251, 146, 60, 0.8)', // Orange
};

const getStagePattern = (type: string) => {
  const color = STAGE_COLORS[type] || 'rgba(200, 200, 200, 0.5)';
  return `repeating-linear-gradient(45deg, transparent, transparent 4px, ${color} 4px, ${color} 8px)`;
};

// --- INITIAL MOCK DATA ---
const INITIAL_USERS: User[] = [
  { id: 'u1', name: 'Admin User', username: 'admin', password: 'password', email: 'admin@example.com', role: 'Admin' },
  { id: 'u2', name: 'Alice', username: 'alice', password: 'password', email: 'alice@example.com', role: 'PIC' },
  { id: 'u3', name: 'Bob', username: 'bob', password: 'password', email: 'bob@example.com', role: 'PIC' },
];

const INITIAL_PROJECTS: Project[] = [
  { id: '1', name: 'NIPPN', buildingType: 'Factory & Office', floorArea: 4658.94, projectType: 'New Construction', location: 'HCM', concern: '* ACC DI Trial -> clarify Scope & workflow\n* Timelapse: Owner meeting confirm submission list', picName: 'Alice', status: 'Active', documentLink: 'https://docs.google.com' },
  { id: '2', name: 'POCARI 2nd Lines', buildingType: 'Factory & Office', floorArea: 35488.00, projectType: 'Renovation', location: 'HCM', concern: '* Incoming FF Inspection -> prepare\n* 1st Handover: 2nd AUG', picName: 'Bob', status: 'Active' },
  { id: '3', name: 'AEON LTK', buildingType: 'Retail', floorArea: 14904.60, projectType: 'Renovation', location: 'HCM', concern: '* Add rendering work for owner MTG', picName: 'Alice', status: 'Planning' },
];

const INITIAL_STAGES: Stage[] = [
  { id: 's1', projectId: '1', type: 'Detail DSN', startDate: format(subDays(new Date(), 10), 'yyyy-MM-dd'), endDate: format(addDays(new Date(), 20), 'yyyy-MM-dd') },
  { id: 's2', projectId: '2', type: 'Construction', startDate: format(subDays(new Date(), 5), 'yyyy-MM-dd'), endDate: format(addDays(new Date(), 30), 'yyyy-MM-dd') },
  { id: 's3', projectId: '3', type: 'Tender', startDate: format(subDays(new Date(), 2), 'yyyy-MM-dd'), endDate: format(addDays(new Date(), 15), 'yyyy-MM-dd') },
];

const INITIAL_MILESTONES: Milestone[] = [
  { id: 'm1', projectId: '1', date: format(addDays(new Date(), 2), 'yyyy-MM-dd'), title: 'Timelapse: Tripod set' },
  { id: 'm2', projectId: '1', date: format(addDays(new Date(), 15), 'yyyy-MM-dd'), title: 'DI: Room signage' },
  { id: 'm3', projectId: '2', date: format(addDays(new Date(), 5), 'yyyy-MM-dd'), title: 'Start As-Built Drawing' },
  { id: 'm4', projectId: '3', date: format(addDays(new Date(), 10), 'yyyy-MM-dd'), title: 'Submit Est. to Owner' },
];

const INITIAL_TASK_ROWS: TaskRow[] = [
  { id: 'r1', projectId: '1', title: 'Design Team Tasks' },
  { id: 'r2', projectId: '1', title: 'Client Approvals' },
];

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

// --- MAIN COMPONENT ---
export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'timeline' | 'projects' | 'dashboard' | 'admin'>('timeline');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectDetailMode, setProjectDetailMode] = useState<'list' | 'timeline'>('list');
  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [stages, setStages] = useState<Stage[]>(INITIAL_STAGES);
  const [milestones, setMilestones] = useState<Milestone[]>(INITIAL_MILESTONES);
  const [taskRows, setTaskRows] = useState<TaskRow[]>(INITIAL_TASK_ROWS);

  if (!currentUser) {
    return <LoginScreen users={users} onLogin={setCurrentUser} />;
  }

  return (
    <div className="flex h-screen bg-gray-50 font-sans text-sm overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shadow-xl z-50 shrink-0">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-blue-400" />
            PM Master
          </h1>
        </div>
        
        <div className="p-4">
          <div className="mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">Menu</div>
          <nav className="space-y-1">
            <button
              onClick={() => { setActiveTab('timeline'); setActiveProjectId(null); setEditProjectId(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${activeTab === 'timeline' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <Calendar className="w-4 h-4" />
              Project Timeline
            </button>
            <button
              onClick={() => { setActiveTab('projects'); setActiveProjectId(null); setEditProjectId(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${activeTab === 'projects' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <FolderKanban className="w-4 h-4" />
              All Projects
            </button>
            <button
              onClick={() => { setActiveTab('dashboard'); setActiveProjectId(null); setEditProjectId(null); }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${activeTab === 'dashboard' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
            >
              <BarChart3 className="w-4 h-4" />
              Project Dashboard
            </button>
            {currentUser.role === 'Admin' && (
              <button
                onClick={() => { setActiveTab('admin'); setActiveProjectId(null); setEditProjectId(null); }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${activeTab === 'admin' ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white'}`}
              >
                <BarChart3 className="w-4 h-4" />
                Admin Dashboard
              </button>
            )}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold">
              {currentUser.name.charAt(0)}
            </div>
            <div>
              <div className="text-sm font-medium text-white">{currentUser.name}</div>
              <div className="text-xs text-slate-400">{currentUser.role}</div>
            </div>
          </div>
          <button
            onClick={() => setCurrentUser(null)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-slate-300 bg-slate-800 rounded-md hover:bg-slate-700 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {activeTab === 'timeline' ? (
          activeProjectId ? (
            <ProjectDetailView 
              projectId={activeProjectId}
              initialMode={projectDetailMode}
              onBack={() => setActiveProjectId(null)}
              projects={projects}
              milestones={milestones}
              setMilestones={setMilestones}
              stages={stages}
              setStages={setStages}
              taskRows={taskRows}
              setTaskRows={setTaskRows}
            />
          ) : (
            <TimelineView 
              currentUser={currentUser}
              projects={projects} setProjects={setProjects}
              stages={stages} setStages={setStages}
              milestones={milestones} setMilestones={setMilestones}
              users={users}
              onProjectDoubleClick={(id: string, mode: 'list' | 'timeline') => {
                setActiveProjectId(id);
                setProjectDetailMode(mode);
              }}
              onEditProjectInfo={(id: string) => {
                setEditProjectId(id);
                setActiveTab('projects');
              }}
            />
          )
        ) : activeTab === 'projects' ? (
          <ProjectManagementTab 
            projects={projects} setProjects={setProjects}
            stages={stages} setStages={setStages}
            users={users}
            initialEditProjectId={editProjectId}
            onCloseEdit={() => setEditProjectId(null)}
          />
        ) : activeTab === 'dashboard' ? (
          <ProjectDashboardTab projects={projects} stages={stages} milestones={milestones} />
        ) : (
          <AdminDashboard 
            users={users} setUsers={setUsers}
            projects={projects}
            milestones={milestones}
          />
        )}
      </main>
    </div>
  );
}

// ==========================================
// PROJECT DASHBOARD TAB COMPONENT
// ==========================================
function ProjectDashboardTab({ projects, stages, milestones }: any) {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  
  const years = useMemo(() => {
    const allDates = [
      ...stages.map((s: Stage) => s.startDate),
      ...stages.map((s: Stage) => s.endDate),
      ...milestones.map((m: Milestone) => m.date),
      ...milestones.map((m: Milestone) => m.endDate).filter(Boolean)
    ].filter(Boolean);
    
    const uniqueYears = Array.from(new Set(allDates.map(d => d.substring(0, 4)))).sort();
    if (uniqueYears.length === 0) return [new Date().getFullYear().toString()];
    return uniqueYears;
  }, [stages, milestones]);

  const projectsByMonth = useMemo(() => {
    const data = Array.from({ length: 12 }, (_, i) => ({
      name: format(new Date(2000, i, 1), 'MMM'),
      activeProjects: 0,
      completedProjects: 0,
      newProjects: 0
    }));

    projects.forEach((p: Project) => {
      const projectStages = stages.filter((s: Stage) => s.projectId === p.id);
      if (projectStages.length === 0) return;

      const startDates = projectStages.map((s: Stage) => s.startDate).filter(Boolean).sort();
      const endDates = projectStages.map((s: Stage) => s.endDate).filter(Boolean).sort();
      
      if (startDates.length === 0) return;
      
      const projStart = startDates[0];
      const projEnd = endDates.length > 0 ? endDates[endDates.length - 1] : null;

      if (projStart.startsWith(selectedYear)) {
        const startMonth = parseInt(projStart.substring(5, 7), 10) - 1;
        data[startMonth].newProjects += 1;
      }

      if (projEnd && projEnd.startsWith(selectedYear) && p.status === 'Completed') {
        const endMonth = parseInt(projEnd.substring(5, 7), 10) - 1;
        data[endMonth].completedProjects += 1;
      }

      for (let i = 0; i < 12; i++) {
        const monthStart = `${selectedYear}-${String(i + 1).padStart(2, '0')}-01`;
        const monthEnd = `${selectedYear}-${String(i + 1).padStart(2, '0')}-31`;
        
        if (projStart <= monthEnd && (!projEnd || projEnd >= monthStart)) {
          data[i].activeProjects += 1;
        }
      }
    });

    return data;
  }, [projects, stages, selectedYear]);

  const projectTypeData = useMemo(() => {
    const counts = projects.reduce((acc: any, p: Project) => {
      acc[p.buildingType] = (acc[p.buildingType] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [projects]);

  return (
    <div className="flex flex-col h-full bg-gray-50 overflow-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Project Dashboard</h2>
          <p className="text-sm text-gray-500">Overview of project metrics over time.</p>
        </div>
        <div>
          <select 
            value={selectedYear} 
            onChange={(e) => setSelectedYear(e.target.value)}
            className="p-2 border border-gray-300 rounded-md bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
          >
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Project Activity ({selectedYear})</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectsByMonth} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6b7280', fontSize: 12 }} />
                <RechartsTooltip 
                  cursor={{ fill: '#f3f4f6' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
                <Bar dataKey="activeProjects" name="Active Projects" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="newProjects" name="New Projects" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completedProjects" name="Completed" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Projects by Type</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={projectTypeData}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={120}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {projectTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                />
                <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// LOGIN SCREEN COMPONENT
// ==========================================
function LoginScreen({ users, onLogin }: { users: User[], onLogin: (u: User) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const user = users.find(u => u.username === username && u.password === password);
    if (user) {
      onLogin(user);
    } else {
      setError('Invalid username or password.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-100">
      <div className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden">
        <div className="bg-blue-600 p-8 text-center">
          <Building2 className="w-12 h-12 text-white mx-auto mb-3" />
          <h2 className="text-2xl font-bold text-white">PM Master</h2>
          <p className="text-blue-100 text-sm mt-1">Project Management System</p>
        </div>
        <form onSubmit={handleLogin} className="p-8 space-y-6">
          {error && <div className="p-3 bg-red-50 text-red-600 text-xs rounded-md border border-red-200">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
            <div className="relative">
              <UserIcon className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
              <input 
                type="text" 
                className="w-full pl-10 p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="Enter username"
                value={username}
                onChange={e => setUsername(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <div className="relative">
              <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" />
              <input 
                type="password" 
                className="w-full pl-10 p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                placeholder="Enter password"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors shadow-md">
            Sign In
          </button>
          <div className="text-center text-xs text-gray-500 mt-4">
            Demo Accounts:<br/>
            Admin: admin / password<br/>
            PIC: alice / password
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// PROJECT MANAGEMENT TAB COMPONENT
// ==========================================
function ProjectManagementTab({ projects, setProjects, stages, setStages, users, initialEditProjectId, onCloseEdit }: any) {
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [projectStages, setProjectStages] = useState<Stage[]>([]);
  const [sortConfig, setSortConfig] = useState<{ key: keyof Project; direction: 'asc' | 'desc' } | null>(null);

  const sortedProjects = useMemo(() => {
    let sortableProjects = [...projects];
    if (sortConfig !== null) {
      sortableProjects.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableProjects;
  }, [projects, sortConfig]);

  const requestSort = (key: keyof Project) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  useEffect(() => {
    if (initialEditProjectId) {
      const p = projects.find((proj: Project) => proj.id === initialEditProjectId);
      if (p) {
        setEditingProject(p);
        setProjectStages(stages.filter((s: Stage) => s.projectId === p.id));
      }
    }
  }, [initialEditProjectId, projects, stages]);

  const handleEditClick = (project: Project) => {
    setEditingProject(project);
    setProjectStages(stages.filter((s: Stage) => s.projectId === project.id));
  };

  const handleCloseEdit = () => {
    setEditingProject(null);
    if (onCloseEdit) onCloseEdit();
  };

  const handleSaveProject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingProject) return;

    const formData = new FormData(e.currentTarget);
    const updatedProject: Project = {
      ...editingProject,
      name: formData.get('name') as string,
      documentLink: formData.get('documentLink') as string,
      buildingType: formData.get('buildingType') as string,
      floorArea: Number(formData.get('floorArea')),
      projectType: formData.get('projectType') as string,
      location: formData.get('location') as string,
      picName: formData.get('picName') as string,
      status: formData.get('status') as any,
    };

    setProjects(projects.map((p: Project) => p.id === updatedProject.id ? updatedProject : p));
    
    // Update stages
    const otherStages = stages.filter((s: Stage) => s.projectId !== updatedProject.id);
    setStages([...otherStages, ...projectStages]);
    
    handleCloseEdit();
  };

  const handleStageChange = (stageType: StageType, field: 'startDate' | 'endDate', value: string) => {
    setProjectStages(prev => {
      const existing = prev.find(s => s.type === stageType);
      if (existing) {
        return prev.map(s => s.type === stageType ? { ...s, [field]: value } : s);
      } else {
        return [...prev, {
          id: Math.random().toString(36).substr(2, 9),
          projectId: editingProject!.id,
          type: stageType,
          startDate: field === 'startDate' ? value : '',
          endDate: field === 'endDate' ? value : '',
          color: STAGE_COLORS[stageType]
        }];
      }
    });
  };

  return (
    <div className="flex flex-col h-full bg-white">
      <header className="px-6 py-4 border-b border-gray-200 bg-white">
        <h2 className="text-xl font-bold text-gray-900">All Projects Management</h2>
        <p className="text-xs text-gray-500">Manage all past, present, and future projects. Double-click a row to edit details and phases.</p>
      </header>
      
      <div className="flex-1 overflow-auto p-6">
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold">
              <tr>
                <th className="p-3 cursor-pointer hover:bg-gray-100" onClick={() => requestSort('name')}>Project Name {sortConfig?.key === 'name' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                <th className="p-3 cursor-pointer hover:bg-gray-100" onClick={() => requestSort('buildingType')}>Type {sortConfig?.key === 'buildingType' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                <th className="p-3 cursor-pointer hover:bg-gray-100" onClick={() => requestSort('floorArea')}>Area (m²) {sortConfig?.key === 'floorArea' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                <th className="p-3 cursor-pointer hover:bg-gray-100" onClick={() => requestSort('location')}>Location {sortConfig?.key === 'location' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                <th className="p-3 cursor-pointer hover:bg-gray-100" onClick={() => requestSort('picName')}>PIC {sortConfig?.key === 'picName' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                <th className="p-3 cursor-pointer hover:bg-gray-100" onClick={() => requestSort('status')}>Status {sortConfig?.key === 'status' ? (sortConfig.direction === 'asc' ? '↑' : '↓') : ''}</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {sortedProjects.map((p: Project) => (
                <tr key={p.id} className="hover:bg-gray-50 cursor-pointer" onDoubleClick={() => handleEditClick(p)}>
                  <td className="p-3">
                    <div className="font-medium text-gray-900">{p.name}</div>
                    {p.documentLink && (
                      <a href={p.documentLink} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1" onClick={e => e.stopPropagation()}>
                        <LinkIcon className="w-3 h-3" /> Document Link
                      </a>
                    )}
                  </td>
                  <td className="p-3 text-sm text-gray-700">{p.buildingType} / {p.projectType}</td>
                  <td className="p-3 text-sm text-gray-700">{p.floorArea.toLocaleString()}</td>
                  <td className="p-3 text-sm text-gray-700">{p.location}</td>
                  <td className="p-3 text-sm text-gray-700">{p.picName}</td>
                  <td className="p-3">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${p.status === 'Completed' ? 'bg-green-100 text-green-800' : p.status === 'Planning' ? 'bg-yellow-100 text-yellow-800' : 'bg-blue-100 text-blue-800'}`}>
                      {p.status || 'Active'}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button onClick={(e) => { e.stopPropagation(); handleEditClick(p); }} className="text-blue-600 hover:text-blue-800 text-sm font-medium">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm overflow-y-auto py-10">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl overflow-hidden my-auto">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-lg font-bold text-gray-900">Edit Project: {editingProject.name}</h2>
              <button type="button" onClick={handleCloseEdit} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveProject} className="p-6 space-y-6">
              
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">Basic Info</h3>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Project Name</label><input required name="name" defaultValue={editingProject.name} type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
                  <div><label className="block text-xs font-medium text-gray-700 mb-1">Document Link</label><input name="documentLink" defaultValue={editingProject.documentLink || ''} type="url" placeholder="https://..." className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Building Type</label><input required name="buildingType" defaultValue={editingProject.buildingType} type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Floor Area (m²)</label><input required name="floorArea" defaultValue={editingProject.floorArea} type="number" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Project Type</label><select name="projectType" defaultValue={editingProject.projectType} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white"><option value="New Construction">New Construction</option><option value="Renovation">Renovation</option></select></div>
                    <div><label className="block text-xs font-medium text-gray-700 mb-1">Location</label><select name="location" defaultValue={editingProject.location} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white"><option value="HCM">HCM</option><option value="HN">HN</option></select></div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Assign PIC</label>
                      <select name="picName" defaultValue={editingProject.picName} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white">
                        {users.filter((u: User) => u.role === 'PIC').map((u: User) => <option key={u.id} value={u.name}>{u.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                      <select name="status" defaultValue={editingProject.status || 'Active'} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white">
                        <option value="Planning">Planning</option>
                        <option value="Active">Active</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">Project Phases (Stages)</h3>
                  {Object.keys(STAGE_COLORS).map((stageType) => {
                    const stage = projectStages.find(s => s.type === stageType);
                    return (
                      <div key={stageType} className="p-3 border border-gray-200 rounded-md bg-gray-50">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: STAGE_COLORS[stageType as StageType] }}></div>
                          <span className="text-xs font-bold text-gray-700">{stageType}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-gray-500 uppercase">Start</label>
                            <input 
                              type="date" 
                              value={stage?.startDate || ''} 
                              onChange={(e) => handleStageChange(stageType as StageType, 'startDate', e.target.value)}
                              className="w-full p-1.5 border border-gray-300 rounded text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-500 uppercase">End</label>
                            <input 
                              type="date" 
                              value={stage?.endDate || ''} 
                              onChange={(e) => handleStageChange(stageType as StageType, 'endDate', e.target.value)}
                              className="w-full p-1.5 border border-gray-300 rounded text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button type="button" onClick={handleCloseEdit} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// ADMIN DASHBOARD COMPONENT
// ==========================================
function AdminDashboard({ users, setUsers, projects, milestones }: any) {
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [visibleWidgets, setVisibleWidgets] = useState<string[]>(['taskWorkload', 'projectsByType', 'userManagement']);

  const toggleWidget = (widget: string) => {
    setVisibleWidgets(prev => 
      prev.includes(widget) ? prev.filter(w => w !== widget) : [...prev, widget]
    );
  };

  // Chart Data Prep
  const tasksPerUser = users.filter((u: User) => u.role === 'PIC').map((u: User) => ({
    name: u.name,
    tasks: milestones.filter((m: Milestone) => projects.find((p: Project) => p.id === m.projectId)?.picName === u.name).length
  }));

  const projectTypes = projects.reduce((acc: any, p: Project) => {
    const type = p.projectType;
    const existing = acc.find((item: any) => item.name === type);
    if (existing) existing.value += 1;
    else acc.push({ name: type, value: 1 });
    return acc;
  }, []);

  const handleAddOrEditUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const userData = {
      name: formData.get('name') as string,
      username: formData.get('username') as string,
      password: formData.get('password') as string,
      email: formData.get('email') as string,
      role: formData.get('role') as 'Admin' | 'PIC',
    };

    if (editingUser) {
      setUsers(users.map((u: User) => u.id === editingUser.id ? { ...u, ...userData } : u));
      setEditingUser(null);
    } else {
      setUsers([...users, { id: Math.random().toString(36).substr(2, 9), ...userData }]);
      setIsAddUserModalOpen(false);
    }
  };

  const handleSendReminder = (email: string) => {
    alert(`Reminder email sent to ${email} for upcoming/overdue tasks!`);
  };

  return (
    <div className="flex-1 overflow-auto bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Admin Dashboard</h2>
            <p className="text-gray-500 text-sm">Manage users, view analytics, and send reminders.</p>
          </div>
          <button
            onClick={() => setIsCustomizeModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
          >
            <Settings className="w-4 h-4" />
            Customize Dashboard
          </button>
        </div>

        {/* CHARTS ROW */}
        {(visibleWidgets.includes('taskWorkload') || visibleWidgets.includes('projectsByType')) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {visibleWidgets.includes('taskWorkload') && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Task Workload per PIC</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={tasksPerUser} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} />
                      <YAxis axisLine={false} tickLine={false} />
                      <RechartsTooltip cursor={{fill: '#f3f4f6'}} />
                      <Bar dataKey="tasks" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Total Tasks/Milestones" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {visibleWidgets.includes('projectsByType') && (
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Projects by Type</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={projectTypes} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                        {projectTypes.map((entry: any, index: number) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip />
                      <Legend verticalAlign="bottom" height={36}/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {/* USER MANAGEMENT TABLE */}
        {visibleWidgets.includes('userManagement') && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-white">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-semibold text-gray-800">User Management</h3>
            </div>
            <button
              onClick={() => setIsAddUserModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add User
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold">
                  <th className="p-4">Name</th>
                  <th className="p-4">Username</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map((user: User) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4 font-medium text-gray-900 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                        {user.name.charAt(0)}
                      </div>
                      {user.name}
                    </td>
                    <td className="p-4 text-gray-600">{user.username}</td>
                    <td className="p-4 text-gray-600">{user.email}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${user.role === 'Admin' ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => setEditingUser(user)}
                          className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                          title="Edit User"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {user.role === 'PIC' && (
                          <button 
                            onClick={() => handleSendReminder(user.email)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                            title="Send email reminder for tasks"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            Remind
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT USER */}
      {(isAddUserModalOpen || editingUser) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">{editingUser ? 'Edit User' : 'Add New User'}</h2>
              <button onClick={() => { setIsAddUserModalOpen(false); setEditingUser(null); }} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddOrEditUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                <input required name="name" defaultValue={editingUser?.name} type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Email (For Reminders)</label>
                <input required name="email" defaultValue={editingUser?.email} type="email" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Username</label>
                  <input required name="username" defaultValue={editingUser?.username} type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Password</label>
                  <input required name="password" defaultValue={editingUser?.password} type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Role</label>
                <select name="role" defaultValue={editingUser?.role || 'PIC'} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white">
                  <option value="PIC">PIC (Team Member)</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => { setIsAddUserModalOpen(false); setEditingUser(null); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOMIZE DASHBOARD MODAL */}
      {isCustomizeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-lg font-bold text-gray-900">Customize Dashboard</h2>
              <button onClick={() => setIsCustomizeModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-500 mb-4">Select the widgets you want to display on your dashboard.</p>
              
              <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                <input type="checkbox" checked={visibleWidgets.includes('taskWorkload')} onChange={() => toggleWidget('taskWorkload')} className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500" />
                <span className="text-sm font-medium text-gray-700">Task Workload per PIC</span>
              </label>
              
              <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                <input type="checkbox" checked={visibleWidgets.includes('projectsByType')} onChange={() => toggleWidget('projectsByType')} className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500" />
                <span className="text-sm font-medium text-gray-700">Projects by Type</span>
              </label>
              
              <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                <input type="checkbox" checked={visibleWidgets.includes('userManagement')} onChange={() => toggleWidget('userManagement')} className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500" />
                <span className="text-sm font-medium text-gray-700">User Management Table</span>
              </label>

              <div className="pt-4 flex justify-end">
                <button onClick={() => setIsCustomizeModalOpen(false)} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">Done</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// TIMELINE VIEW COMPONENT (GANTT)
// ==========================================
function TimelineView({ currentUser, projects, setProjects, stages, setStages, milestones, setMilestones, users, onProjectDoubleClick, onEditProjectInfo }: any) {
  const [editingConcernId, setEditingConcernId] = useState<string | null>(null);
  const [concernText, setConcernText] = useState('');
  const [isAddProjectModalOpen, setIsAddProjectModalOpen] = useState(false);
  const [isAddMilestoneModalOpen, setIsAddMilestoneModalOpen] = useState(false);
  const [selectedDateForMilestone, setSelectedDateForMilestone] = useState<{ projectId: string; date: string } | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);

  const visibleProjects = currentUser.role === 'Admin' ? projects : projects.filter((p: Project) => p.picName === currentUser.name);

  const today = new Date();
  const next30Days = addDays(today, 30);

  const timelineDates = useMemo(() => {
    const start = subDays(new Date(), 15);
    const end = addDays(new Date(), 45);
    return eachDayOfInterval({ start, end });
  }, []);

  const handleSaveConcern = (projectId: string) => {
    setProjects(projects.map((p: Project) => p.id === projectId ? { ...p, concern: concernText } : p));
    setEditingConcernId(null);
  };

  const handleAddProject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newProject: Project = {
      id: Math.random().toString(36).substr(2, 9),
      name: formData.get('name') as string,
      buildingType: formData.get('buildingType') as string,
      floorArea: Number(formData.get('floorArea')),
      projectType: formData.get('projectType') as string,
      location: formData.get('location') as string,
      concern: formData.get('concern') as string,
      picName: formData.get('picName') as string,
    };
    setProjects([...projects, newProject]);
    setIsAddProjectModalOpen(false);
  };

  const handleAddMilestone = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedDateForMilestone && !editingMilestone) return;
    const formData = new FormData(e.currentTarget);
    
    if (editingMilestone) {
      const updatedMilestone: Milestone = {
        ...editingMilestone,
        title: formData.get('title') as string,
      };
      setMilestones(milestones.map((m: Milestone) => m.id === editingMilestone.id ? updatedMilestone : m));
    } else if (selectedDateForMilestone) {
      const newMilestone: Milestone = {
        id: Math.random().toString(36).substr(2, 9),
        projectId: selectedDateForMilestone.projectId,
        date: selectedDateForMilestone.date,
        title: formData.get('title') as string,
      };
      setMilestones([...milestones, newMilestone]);
    }
    
    setIsAddMilestoneModalOpen(false);
    setSelectedDateForMilestone(null);
    setEditingMilestone(null);
  };

  const openEditMilestoneModal = (milestone: Milestone) => {
    setEditingMilestone(milestone);
    setIsAddMilestoneModalOpen(true);
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-200 shadow-sm z-40">
        <div>
          <h2 className="text-xl font-bold text-gray-900 leading-tight">Project Master Timeline</h2>
          <p className="text-xs text-gray-500">Double-click on the "Upcoming Tasks" column to view detailed project timeline.</p>
        </div>
        {currentUser.role === 'Admin' && (
          <button onClick={() => setIsAddProjectModalOpen(true)} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" /> Add Project
          </button>
        )}
      </header>

      <div className="flex-1 overflow-auto relative">
        <table className="w-full border-collapse min-w-max">
          <thead className="sticky top-0 z-30 bg-gray-100 shadow-sm">
            <tr>
              <th className="sticky left-0 z-40 bg-gray-100 border-b border-r border-gray-300 p-3 text-left font-semibold text-gray-700 w-40 min-w-[10rem] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                PROJECT NAME
              </th>
              <th className="sticky left-40 z-40 bg-gray-100 border-b border-r border-gray-300 p-3 text-left font-semibold text-gray-700 w-48 min-w-[12rem] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                PJ Info
              </th>
              <th className="sticky left-[22rem] z-40 bg-gray-100 border-b border-r border-gray-300 p-3 text-left font-semibold text-gray-700 w-56 min-w-[14rem] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                Keypoint / Concern
              </th>
              <th className="sticky left-[36rem] z-40 bg-blue-50 border-b border-r border-blue-200 p-3 text-left font-semibold text-blue-800 w-56 min-w-[14rem] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                Upcoming Tasks (30 Days)
              </th>
              <th className="sticky left-[50rem] z-40 bg-gray-100 border-b border-r border-gray-300 p-3 text-center font-semibold text-gray-700 w-20 min-w-[5rem] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                PIC
              </th>

              {timelineDates.map((date, i) => {
                const isWknd = isWeekend(date);
                const isToday = isSameDay(date, new Date());
                return (
                  <th key={i} className={`border-b border-r border-gray-300 p-1 text-center min-w-[32px] text-xs font-medium ${isWknd ? 'bg-gray-200 text-gray-500' : 'bg-white text-gray-700'} ${isToday ? 'bg-blue-100 text-blue-700 border-b-2 border-b-blue-600' : ''}`}>
                    <div className="flex flex-col items-center">
                      <span className="opacity-50 text-[10px] uppercase">{format(date, 'MMM')}</span>
                      <span>{format(date, 'dd')}</span>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {visibleProjects.length === 0 ? (
              <tr><td colSpan={5 + timelineDates.length} className="p-8 text-center text-gray-500">No projects assigned to you currently.</td></tr>
            ) : visibleProjects.map((project: Project) => {
              
              // Find upcoming tasks within 30 days
              const projectTasks = milestones.filter((m: Milestone) => m.projectId === project.id);
              const upcomingTasks = projectTasks.filter((m: Milestone) => {
                const mDate = parseISO(m.date);
                return isWithinInterval(mDate, { start: subDays(today, 1), end: next30Days });
              }).sort((a: Milestone, b: Milestone) => a.date.localeCompare(b.date));

              return (
                <tr key={project.id} className="group hover:bg-gray-50/50 transition-colors">
                  <td className="sticky left-0 z-20 bg-white border-b border-r border-gray-300 p-3 align-top shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] group-hover:bg-gray-50">
                    <div className="font-bold text-lg text-gray-900">{project.name}</div>
                    {project.documentLink && (
                      <a href={project.documentLink} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1">
                        <LinkIcon className="w-3 h-3" /> Document
                      </a>
                    )}
                  </td>
                  <td 
                    className="sticky left-40 z-20 bg-white border-b border-r border-gray-300 p-2 align-top shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] group-hover:bg-gray-50 cursor-pointer hover:bg-blue-50/30 transition-colors"
                    onDoubleClick={() => onEditProjectInfo && onEditProjectInfo(project.id)}
                    title="Double-click to edit project info and phases"
                  >
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                      <span className="text-gray-500">Type:</span> <span className="font-medium truncate" title={project.buildingType}>{project.buildingType}</span>
                      <span className="text-gray-500">Area:</span> <span className="font-medium">{project.floorArea.toLocaleString()} m²</span>
                      <span className="text-gray-500">PJ Type:</span> <span className="font-medium truncate" title={project.projectType}>{project.projectType}</span>
                      <span className="text-gray-500">Loc:</span> <span className="font-medium">{project.location}</span>
                    </div>
                  </td>
                  <td className="sticky left-[22rem] z-20 bg-white border-b border-r border-gray-300 p-2 align-top shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] group-hover:bg-gray-50">
                    {editingConcernId === project.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea className="w-full p-2 text-xs border border-blue-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none" rows={4} value={concernText} onChange={(e) => setConcernText(e.target.value)} autoFocus />
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setEditingConcernId(null)} className="p-1 text-gray-500 hover:bg-gray-100 rounded"><X className="w-4 h-4" /></button>
                          <button onClick={() => handleSaveConcern(project.id)} className="p-1 text-blue-600 hover:bg-blue-50 rounded"><Save className="w-4 h-4" /></button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-red-600 whitespace-pre-wrap cursor-pointer hover:bg-red-50 p-1 rounded border border-transparent hover:border-red-200 transition-colors min-h-[60px]" onClick={() => { setConcernText(project.concern); setEditingConcernId(project.id); }} title="Click to edit concerns">
                        {project.concern || <span className="text-gray-400 italic">Click to add concerns...</span>}
                      </div>
                    )}
                  </td>
                  
                  {/* UPCOMING TASKS COLUMN */}
                  <td 
                    onDoubleClick={() => onProjectDoubleClick(project.id, 'list')}
                    className="sticky left-[36rem] z-20 bg-blue-50/30 border-b border-r border-blue-200 p-2 align-top shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] hover:bg-blue-100/50 cursor-pointer transition-colors"
                    title="Double click to manage all tasks"
                  >
                    <div className="flex flex-col gap-1.5 max-h-24 overflow-y-auto pr-1">
                      {upcomingTasks.length === 0 ? (
                        <span className="text-xs text-gray-400 italic">No tasks in next 30 days</span>
                      ) : (
                        upcomingTasks.map((task: Milestone) => (
                          <div 
                            key={task.id} 
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              onProjectDoubleClick(project.id, 'timeline');
                            }}
                            className="flex items-start gap-1.5 text-xs bg-white p-1.5 rounded border border-blue-100 shadow-sm hover:border-blue-300 cursor-pointer transition-colors group"
                            title="Double click to view detailed timeline"
                          >
                            <span className="font-semibold text-blue-700 shrink-0">{format(parseISO(task.date), 'dd/MM')}</span>
                            <span className="text-gray-700 truncate flex-1" title={task.title}>{task.title}</span>
                            <button 
                              onClick={(e) => { e.stopPropagation(); openEditMilestoneModal(task); }}
                              className="opacity-0 group-hover:opacity-100 text-blue-600 hover:text-blue-800 p-0.5"
                              title="Edit Task"
                            >
                              <Edit className="w-3 h-3" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </td>

                  <td className="sticky left-[50rem] z-20 bg-white border-b border-r border-gray-300 p-3 align-top text-center shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] group-hover:bg-gray-50">
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold border border-indigo-200">{project.picName.charAt(0)}</div>
                      <span className="text-xs font-medium text-gray-700">{project.picName}</span>
                    </div>
                  </td>

                  {timelineDates.map((date, i) => {
                    const dateStr = format(date, 'yyyy-MM-dd');
                    const isWknd = isWeekend(date);
                    const activeStage = stages.find((s: Stage) => s.projectId === project.id && dateStr >= s.startDate && dateStr <= s.endDate);
                    const dayMilestones = projectTasks.filter((m: Milestone) => m.date === dateStr);

                    return (
                      <td key={i} onDoubleClick={() => { setSelectedDateForMilestone({ projectId: project.id, date: dateStr }); setIsAddMilestoneModalOpen(true); }} className={`relative border-b border-r border-gray-200 p-0 h-28 min-w-[32px] cursor-crosshair hover:bg-blue-50/50 transition-colors ${isWknd ? 'bg-gray-50' : 'bg-white'}`}>
                        {activeStage && (
                          <div className="absolute inset-0 opacity-40 [background-image:repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(0,0,0,0.05)_2px,rgba(0,0,0,0.05)_4px)]" style={{ backgroundColor: activeStage.color }} />
                        )}
                        {dayMilestones.map((m: Milestone, idx: number) => (
                          <div key={m.id} onClick={(e) => { e.stopPropagation(); openEditMilestoneModal(m); }} className="absolute z-10 flex items-start gap-1 w-max max-w-[150px] cursor-pointer hover:scale-105 transition-transform" style={{ top: `${(idx * 20) + 4}px`, left: '4px' }} title="Click to edit milestone">
                            <span className="text-[10px] leading-none mt-0.5 text-blue-600">▼</span>
                            <span className="text-[10px] font-bold text-gray-900 leading-tight bg-white/90 px-1 rounded shadow-sm backdrop-blur-sm border border-blue-200 hover:border-blue-400">{m.title}</span>
                          </div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MODALS */}
      {isAddProjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">Add New Project</h2>
              <button onClick={() => setIsAddProjectModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddProject} className="p-6 space-y-4">
              <div><label className="block text-xs font-medium text-gray-700 mb-1">Project Name</label><input required name="name" type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Building Type</label><input required name="buildingType" type="text" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Floor Area (m²)</label><input required name="floorArea" type="number" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Project Type</label><select name="projectType" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white"><option value="New Construction">New Construction</option><option value="Renovation">Renovation</option></select></div>
                <div><label className="block text-xs font-medium text-gray-700 mb-1">Location</label><select name="location" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white"><option value="HCM">HCM</option><option value="HN">HN</option></select></div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Assign PIC</label>
                <select name="picName" className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm bg-white">
                  {users.filter((u: User) => u.role === 'PIC').map((u: User) => <option key={u.id} value={u.name}>{u.name}</option>)}
                </select>
              </div>
              <div><label className="block text-xs font-medium text-gray-700 mb-1">Initial Concerns</label><textarea name="concern" rows={3} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none" /></div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsAddProjectModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">Create Project</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(isAddMilestoneModalOpen && (selectedDateForMilestone || editingMilestone)) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">{editingMilestone ? 'Edit Milestone' : 'Add Milestone'}</h2>
              <button onClick={() => { setIsAddMilestoneModalOpen(false); setEditingMilestone(null); }} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddMilestone} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Selected Date</label>
                <div className="p-2 bg-gray-50 border border-gray-200 rounded-md text-sm font-medium text-gray-700">
                  {format(parseISO(editingMilestone?.date || selectedDateForMilestone?.date || new Date().toISOString()), 'EEEE, MMMM do, yyyy')}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Milestone Title</label>
                <input required name="title" type="text" defaultValue={editingMilestone?.title || ''} autoFocus className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" placeholder="e.g., Submit Est. to Owner" />
              </div>
              <div className="pt-4 flex justify-between items-center">
                {editingMilestone ? (
                  <button type="button" onClick={() => {
                    if (window.confirm('Are you sure you want to delete this milestone?')) {
                      setMilestones(milestones.filter((m: Milestone) => m.id !== editingMilestone.id));
                      setIsAddMilestoneModalOpen(false);
                      setEditingMilestone(null);
                    }
                  }} className="text-xs font-medium text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50">
                    Delete
                  </button>
                ) : <div />}
                <div className="flex gap-3">
                  <button type="button" onClick={() => { setIsAddMilestoneModalOpen(false); setEditingMilestone(null); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                  <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">{editingMilestone ? 'Save Changes' : 'Add Milestone'}</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// PROJECT DETAIL VIEW COMPONENT
// ==========================================
function ProjectDetailView({ projectId, initialMode, onBack, projects, milestones, setMilestones, stages, taskRows, setTaskRows }: any) {
  const [mode, setMode] = useState<'list' | 'timeline'>(initialMode || 'list');
  const [isAddTaskModalOpen, setIsAddTaskModalOpen] = useState(false);
  const [selectedDateForTask, setSelectedDateForTask] = useState<string | null>(null);
  const [selectedRowIdForTask, setSelectedRowIdForTask] = useState<string | null>(null);
  const [isAddTaskRowModalOpen, setIsAddTaskRowModalOpen] = useState(false);
  const [isPinTask, setIsPinTask] = useState(true);
  const [editingTask, setEditingTask] = useState<Milestone | null>(null);
  const [inlineEditingTaskId, setInlineEditingTaskId] = useState<string | null>(null);
  const [inlineEditingTaskTitle, setInlineEditingTaskTitle] = useState('');

  const handleInlineEditSave = (taskId: string) => {
    if (inlineEditingTaskTitle.trim()) {
      setMilestones(milestones.map((m: Milestone) => m.id === taskId ? { ...m, title: inlineEditingTaskTitle } : m));
    }
    setInlineEditingTaskId(null);
  };

  const project = projects.find((p: Project) => p.id === projectId);
  const projectTasks = milestones.filter((m: Milestone) => m.projectId === projectId).sort((a: Milestone, b: Milestone) => a.date.localeCompare(b.date));
  const projectStages = stages.filter((s: Stage) => s.projectId === projectId);
  const projectTaskRows = taskRows.filter((r: TaskRow) => r.projectId === projectId);

  const timelineDates = useMemo(() => {
    const allDates = [
      ...projectStages.map((s: Stage) => parseISO(s.startDate)),
      ...projectStages.map((s: Stage) => parseISO(s.endDate)),
      ...projectTasks.map((m: Milestone) => parseISO(m.date)),
      new Date()
    ];
    const minDate = subDays(new Date(Math.min(...allDates.map(d => d.getTime()))), 7);
    const maxDate = addDays(new Date(Math.max(...allDates.map(d => d.getTime()))), 14);
    return eachDayOfInterval({ start: minDate, end: maxDate });
  }, [projectStages, projectTasks]);

  if (!project) return null;

  const handleDeleteTask = (id: string) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      setMilestones(milestones.filter((m: Milestone) => m.id !== id));
    }
  };

  const handleAddTask = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    if (editingTask) {
      const updatedTask: Milestone = {
        ...editingTask,
        date: formData.get('date') as string,
        endDate: isPinTask ? undefined : formData.get('endDate') as string,
        isPin: isPinTask,
        title: formData.get('title') as string,
      };
      setMilestones(milestones.map((m: Milestone) => m.id === editingTask.id ? updatedTask : m));
    } else {
      const newTask: Milestone = {
        id: Math.random().toString(36).substr(2, 9),
        projectId: project.id,
        date: formData.get('date') as string,
        endDate: isPinTask ? undefined : formData.get('endDate') as string,
        isPin: isPinTask,
        title: formData.get('title') as string,
        rowId: selectedRowIdForTask || undefined,
      };
      setMilestones([...milestones, newTask]);
    }
    
    setIsAddTaskModalOpen(false);
    setSelectedDateForTask(null);
    setSelectedRowIdForTask(null);
    setIsPinTask(true);
    setEditingTask(null);
  };

  const openEditTaskModal = (task: Milestone) => {
    setEditingTask(task);
    setSelectedDateForTask(task.date);
    setIsPinTask(task.isPin ?? !task.endDate);
    setIsAddTaskModalOpen(true);
  };

  const handleAddTaskRow = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newRow: TaskRow = {
      id: Math.random().toString(36).substr(2, 9),
      projectId: project.id,
      title: formData.get('title') as string,
    };
    setTaskRows([...taskRows, newRow]);
    setIsAddTaskRowModalOpen(false);
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-200 shadow-sm z-10">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-gray-900 leading-tight">{project.name} - Detailed View</h2>
            <p className="text-xs text-gray-500">Manage all tasks and milestones for this project.</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => { setSelectedDateForTask(format(new Date(), 'yyyy-MM-dd')); setIsAddTaskModalOpen(true); }}
            className="flex items-center gap-2 px-4 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button 
              onClick={() => setMode('list')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${mode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Task List
            </button>
            <button 
              onClick={() => setMode('timeline')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${mode === 'timeline' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              Detailed Timeline
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          
          {/* Project Summary Card */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 grid grid-cols-4 gap-6">
            <div><div className="text-xs text-gray-500 mb-1">Building Type</div><div className="font-semibold text-gray-900">{project.buildingType}</div></div>
            <div><div className="text-xs text-gray-500 mb-1">Floor Area</div><div className="font-semibold text-gray-900">{project.floorArea.toLocaleString()} m²</div></div>
            <div><div className="text-xs text-gray-500 mb-1">Location</div><div className="font-semibold text-gray-900">{project.location}</div></div>
            <div><div className="text-xs text-gray-500 mb-1">PIC</div><div className="font-semibold text-gray-900">{project.picName}</div></div>
          </div>

          {mode === 'list' ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <h3 className="text-lg font-semibold text-gray-800">All Tasks & Milestones</h3>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white border-b border-gray-200 text-xs uppercase text-gray-500 font-semibold">
                    <th className="p-4 w-32">Date</th>
                    <th className="p-4">Task Title</th>
                    <th className="p-4 w-32 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {projectTasks.length === 0 ? (
                    <tr><td colSpan={3} className="p-8 text-center text-gray-500">No tasks found for this project.</td></tr>
                  ) : projectTasks.map((task: Milestone) => (
                    <tr key={task.id} className="hover:bg-gray-50">
                      <td className="p-4 font-medium text-gray-900">{format(parseISO(task.date), 'dd MMM yyyy')}</td>
                      <td className="p-4 text-gray-700">{task.title}</td>
                      <td className="p-4 text-right">
                        <button onClick={() => openEditTaskModal(task)} className="text-xs font-medium text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50 mr-2">
                          Edit
                        </button>
                        <button onClick={() => handleDeleteTask(task.id)} className="text-xs font-medium text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
              <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                <h3 className="text-lg font-semibold text-gray-800">Project Timeline</h3>
                <span className="text-xs text-gray-500">Double-click on any cell to add a task at that date.</span>
              </div>
              <div className="flex flex-1 overflow-hidden">
                {/* Stages List Sidebar */}
                <div className="w-48 border-r border-gray-200 bg-gray-50 p-4 overflow-y-auto shrink-0">
                  <h4 className="text-xs font-bold text-gray-700 uppercase mb-3">Project Phases</h4>
                  <div className="space-y-2">
                    {projectStages.map((stage: Stage) => (
                      <div key={stage.id} className="text-xs flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: stage.color }}></div>
                        <span className="font-medium text-gray-800">{stage.type}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Timeline Table */}
                <div className="flex-1 overflow-x-auto">
                  <table className="w-full border-collapse min-w-max">
                    <thead className="bg-gray-100">
                    <tr>
                      <th className="sticky left-0 z-20 bg-gray-100 border-b border-r border-gray-300 p-3 text-left font-semibold text-gray-700 w-48 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                        Item
                      </th>
                      {timelineDates.map((date, i) => (
                        <th key={i} className={`border-b border-r border-gray-300 p-1 text-center min-w-[32px] text-xs font-medium ${isWeekend(date) ? 'bg-gray-200 text-gray-500' : 'bg-white text-gray-700'} ${isSameDay(date, new Date()) ? 'bg-blue-100 text-blue-700 border-b-2 border-b-blue-600' : ''}`}>
                          <div className="flex flex-col items-center">
                            <span className="opacity-50 text-[10px] uppercase">{format(date, 'MMM')}</span>
                            <span>{format(date, 'dd')}</span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {projectTasks.filter((m: Milestone) => !m.rowId).map((task: Milestone) => (
                      <tr key={task.id} className="hover:bg-gray-50">
                        <td 
                          className="sticky left-0 z-20 bg-white border-b border-r border-gray-300 p-3 text-sm text-gray-600 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]"
                          onDoubleClick={() => {
                            setInlineEditingTaskId(task.id);
                            setInlineEditingTaskTitle(task.title);
                          }}
                        >
                          {inlineEditingTaskId === task.id ? (
                            <input
                              autoFocus
                              className="w-full p-1 border border-blue-500 rounded text-sm outline-none focus:ring-2 focus:ring-blue-500/50"
                              value={inlineEditingTaskTitle}
                              onChange={(e) => setInlineEditingTaskTitle(e.target.value)}
                              onBlur={() => handleInlineEditSave(task.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleInlineEditSave(task.id);
                                if (e.key === 'Escape') setInlineEditingTaskId(null);
                              }}
                            />
                          ) : (
                            <div className="flex items-center justify-between group cursor-pointer" onClick={() => { setInlineEditingTaskId(task.id); setInlineEditingTaskTitle(task.title); }} title="Click to edit task name">
                              <span className="truncate pr-2">Task: {task.title}</span>
                              <Edit className="w-3 h-3 text-gray-400 opacity-0 group-hover:opacity-100 shrink-0" />
                            </div>
                          )}
                        </td>
                        {timelineDates.map((date, i) => {
                          const dateStr = format(date, 'yyyy-MM-dd');
                          const isTaskStartDate = dateStr === task.date;
                          const isTaskEndDate = task.endDate && dateStr === task.endDate;
                          const isWithinTask = task.endDate ? (dateStr >= task.date && dateStr <= task.endDate) : isTaskStartDate;
                          const activeStage = projectStages.find((s: Stage) => dateStr >= s.startDate && dateStr <= s.endDate);
                          
                          return (
                            <td key={i} className={`border-b border-r border-gray-200 p-0 h-10 relative ${isWeekend(date) ? 'bg-gray-50' : 'bg-white'}`}>
                              {activeStage && (
                                <div className="absolute inset-0 opacity-40 [background-image:repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(0,0,0,0.05)_2px,rgba(0,0,0,0.05)_4px)]" style={{ backgroundColor: activeStage.color }} />
                              )}
                              {isWithinTask && (
                                task.isPin || !task.endDate ? (
                                  <div className="absolute inset-0 flex items-center justify-center z-10">
                                    <div onClick={(e) => { e.stopPropagation(); openEditTaskModal(task); }} className="w-3 h-3 bg-blue-600 rotate-45 rounded-sm shadow-sm cursor-pointer hover:bg-blue-700 hover:scale-125 transition-transform" title={task.title + ' (Click to edit)'} />
                                  </div>
                                ) : (
                                  <div onClick={(e) => { e.stopPropagation(); openEditTaskModal(task); }} className={`absolute inset-y-1 left-0 right-0 bg-blue-500 opacity-80 cursor-pointer hover:opacity-100 z-10 ${isTaskStartDate ? 'rounded-l-md ml-1' : ''} ${isTaskEndDate ? 'rounded-r-md mr-1' : ''}`} title={task.title + ' (Click to edit)'}>
                                    {isTaskStartDate && <span className="text-[10px] text-white font-bold px-1 truncate absolute inset-0 flex items-center">{task.title}</span>}
                                  </div>
                                )
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    
                    {/* Custom Task Rows */}
                    {projectTaskRows.map((row: TaskRow) => (
                      <tr key={row.id} className="hover:bg-gray-50">
                        <td className="sticky left-0 z-20 bg-white border-b border-r border-gray-300 p-3 text-sm font-semibold text-gray-700 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                          {row.title}
                        </td>
                        {timelineDates.map((date, i) => {
                          const dateStr = format(date, 'yyyy-MM-dd');
                          const tasksOnDate = projectTasks.filter((m: Milestone) => {
                            if (m.rowId !== row.id) return false;
                            if (m.isPin || !m.endDate) return m.date === dateStr;
                            return dateStr >= m.date && dateStr <= m.endDate;
                          });
                          const activeStage = projectStages.find((s: Stage) => dateStr >= s.startDate && dateStr <= s.endDate);
                          
                          return (
                            <td 
                              key={i} 
                              onDoubleClick={() => { setSelectedDateForTask(dateStr); setSelectedRowIdForTask(row.id); setIsAddTaskModalOpen(true); }}
                              className={`border-b border-r border-gray-200 p-0 h-10 relative cursor-crosshair hover:bg-blue-50/50 transition-colors ${isWeekend(date) ? 'bg-gray-50' : 'bg-white'}`}
                              title={`Double click to add task to ${row.title} on ${format(date, 'MMM dd')}`}
                            >
                              {activeStage && (
                                <div className="absolute inset-0 opacity-40 [background-image:repeating-linear-gradient(45deg,transparent,transparent_2px,rgba(0,0,0,0.05)_2px,rgba(0,0,0,0.05)_4px)]" style={{ backgroundColor: activeStage.color }} />
                              )}
                              {tasksOnDate.length > 0 && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-0.5 z-10">
                                  {tasksOnDate.map((t: Milestone) => (
                                    t.isPin || !t.endDate ? (
                                      <div key={t.id} onClick={(e) => { e.stopPropagation(); openEditTaskModal(t); }} className="w-2.5 h-2.5 bg-blue-600 rotate-45 rounded-sm shadow-sm shrink-0 cursor-pointer hover:bg-blue-700 hover:scale-125 transition-transform" title={t.title + ' (Click to edit)'} />
                                    ) : (
                                      <div key={t.id} onClick={(e) => { e.stopPropagation(); openEditTaskModal(t); }} className={`w-full h-4 bg-blue-500 opacity-80 rounded-sm shadow-sm shrink-0 flex items-center px-1 cursor-pointer hover:opacity-100 ${dateStr === t.date ? 'justify-start' : 'justify-center'}`} title={t.title + ' (Click to edit)'}>
                                        {dateStr === t.date && <span className="text-[8px] text-white truncate">{t.title}</span>}
                                      </div>
                                    )
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}

                    {/* Empty row for adding new tasks by timeline */}
                    <tr className="hover:bg-gray-50">
                      <td className="sticky left-0 z-10 bg-white border-b border-r border-gray-300 p-3 text-sm text-gray-400 italic shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)]">
                        + Add standalone task...
                      </td>
                      {timelineDates.map((date, i) => {
                        const dateStr = format(date, 'yyyy-MM-dd');
                        return (
                          <td 
                            key={i} 
                            onDoubleClick={() => { setSelectedDateForTask(dateStr); setSelectedRowIdForTask(null); setIsAddTaskModalOpen(true); }}
                            className={`border-b border-r border-gray-200 p-0 h-10 cursor-crosshair hover:bg-blue-50/50 transition-colors ${isWeekend(date) ? 'bg-gray-50' : 'bg-white'}`}
                            title={`Double click to add standalone task on ${format(date, 'MMM dd')}`}
                          />
                        );
                      })}
                    </tr>
                    
                    {/* Empty row for adding new custom task rows */}
                    <tr className="hover:bg-gray-50">
                      <td 
                        colSpan={timelineDates.length + 1} 
                        className="bg-gray-50 border-b border-gray-300 p-3 text-sm text-blue-600 font-medium cursor-pointer hover:bg-blue-50 transition-colors text-center"
                        onClick={() => setIsAddTaskRowModalOpen(true)}
                      >
                        + Add custom task row
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          )}
        </div>
      </div>

      {/* ADD TASK MODAL */}
      {isAddTaskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">{editingTask ? 'Edit Task' : 'Add Task / Milestone'}</h2>
              <button onClick={() => { setIsAddTaskModalOpen(false); setEditingTask(null); }} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddTask} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Task Title</label>
                <input required name="title" type="text" defaultValue={editingTask?.title || ''} autoFocus className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" placeholder="e.g., Submit Est. to Owner" />
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id="isPinTask" 
                  checked={isPinTask} 
                  onChange={(e) => setIsPinTask(e.target.checked)} 
                  className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                />
                <label htmlFor="isPinTask" className="text-sm font-medium text-gray-700 cursor-pointer">
                  Pin Task (Single Date)
                </label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Start Date</label>
                  <input required name="date" type="date" defaultValue={editingTask?.date || selectedDateForTask || ''} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
                </div>
                {!isPinTask && (
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">End Date</label>
                    <input required name="endDate" type="date" defaultValue={editingTask?.endDate || selectedDateForTask || ''} className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" />
                  </div>
                )}
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => { setIsAddTaskModalOpen(false); setSelectedRowIdForTask(null); setIsPinTask(true); setEditingTask(null); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">{editingTask ? 'Save Changes' : 'Add Task'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD TASK ROW MODAL */}
      {isAddTaskRowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-bold text-gray-900">Add Custom Task Row</h2>
              <button onClick={() => setIsAddTaskRowModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAddTaskRow} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Row Title</label>
                <input required name="title" type="text" autoFocus className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm" placeholder="e.g., Design Phase, Client Approvals" />
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setIsAddTaskRowModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">Add Row</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
