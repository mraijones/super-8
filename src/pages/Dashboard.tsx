import { useEffect, useState, useRef } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/lib/auth';
import { getHiredEmployees, getTasks, type HiredEmployee, type Task } from '@/lib/db';
import { PRICING_PLANS, type PricingPlan } from '@/lib/stripe';
import {
  Users,
  ClipboardList,
  Settings,
  Clock,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Zap,
  Crown,
  Plus,
  Sparkles
} from 'lucide-react';

interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  activeEmployees: number;
  tasksThisMonth: number;
}

interface RecentTask {
  id: string;
  title: string;
  employee_name: string;
  status: string;
  created_at: string;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, profile, isLoading, refreshProfile } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalTasks: 0,
    completedTasks: 0,
    activeEmployees: 0,
    tasksThisMonth: 0,
  });
  const [recentTasks, setRecentTasks] = useState<RecentTask[]>([]);
  const [hiredEmployees, setHiredEmployees] = useState<HiredEmployee[]>([]);
  const [aiEmployees, setAiEmployees] = useState<any[]>([]);

  // Check if user is subscribed
  const isSubscribed = profile?.subscription_status === 'active' || profile?.is_owner;
  const currentPlan: PricingPlan = PRICING_PLANS.find((p) => p.id === profile?.subscription_tier) || PRICING_PLANS[0];

  // Redirect if not logged in
  useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth');
    }
  }, [user, isLoading, navigate]);

  // Load AI employees data
  useEffect(() => {
    async function loadAIEmployees() {
      if (!supabase) return;
      const { data } = await supabase.from('ai_employees').select('*');
      if (data) setAiEmployees(data);
    }
    loadAIEmployees();
  }, []);

  // Load hired employees
  useEffect(() => {
    async function loadHired() {
      if (!user) return;
      const hired = await getHiredEmployees(user.id);
      setHiredEmployees(hired);
    }
    loadHired();
  }, [user]);

  // Load dashboard data
  const prevTasksRef = useRef<any[]>([]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    async function loadData(showToasts = false) {
      if (!user) return;
      try {
        const tasks = await getTasks(user.id, 10);
        
        if (tasks) {
          // Toast for status changes
          if (showToasts && prevTasksRef.current.length) {
            tasks.forEach((t: any) => {
              const prev = prevTasksRef.current.find((pt) => pt.id === t.id);
              if (prev && prev.status !== t.status) {
                if (t.status === 'done') toast.success(`Task "${t.title}" completed!`);
                if (t.status === 'failed') toast.error(`Task "${t.title}" failed.`);
              }
            });
          }
          prevTasksRef.current = tasks;

          // Get employee names
          const employeeMap: Record<string, string> = {};
          aiEmployees.forEach(e => { employeeMap[e.id] = e.name; });

          setRecentTasks(
            tasks.map((t: any) => ({
              id: t.id,
              title: t.title,
              employee_name: employeeMap[t.employee_id] || t.employee_id,
              status: t.status,
              created_at: new Date(t.created_at).toLocaleDateString(),
            }))
          );

          const completedCount = tasks.filter((t: any) => t.status === 'done').length;

          setStats({
            totalTasks: tasks.length,
            completedTasks: completedCount,
            activeEmployees: hiredEmployees.length,
            tasksThisMonth: tasks.length,
          });
        }
      } catch (err) {
        console.error('Error loading tasks:', err);
      }
    }

    loadData();
    interval = setInterval(() => loadData(true), 5000);
    return () => clearInterval(interval);
  }, [user, aiEmployees, hiredEmployees]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-nexus-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-nexus-cyan" />
      </div>
    );
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'done':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'processing':
        return <Clock className="w-4 h-4 text-yellow-400" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <Clock className="w-4 h-4 text-nexus-gray" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      done: 'bg-green-500/20 text-green-400',
      processing: 'bg-yellow-500/20 text-yellow-400',
      failed: 'bg-red-500/20 text-red-400',
      cancelled: 'bg-white/10 text-nexus-gray',
      pending: 'bg-blue-500/20 text-blue-400',
    };
    return variants[status] || variants.pending;
  };

  // Not subscribed - show subscription prompt
  if (!isSubscribed) {
    return (
      <div className="min-h-screen bg-nexus-dark">
        {/* Header */}
        <header className="border-b border-white/5 bg-nexus-dark/80 backdrop-blur-xl sticky top-0 z-50">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-nexus-gradient flex items-center justify-center">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <span className="text-lg font-bold text-white">Nexus AI</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right hidden sm:block">
                  <div className="text-sm text-white">{profile?.full_name || user?.email?.split('@')[0] || 'User'}</div>
                  <div className="text-xs text-nexus-gray">{user?.email || ''}</div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>
                  <Settings className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        </header>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="w-20 h-20 rounded-full bg-nexus-gradient flex items-center justify-center mx-auto mb-6">
              <Crown className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-4">
              Subscribe to Get Started
            </h1>
            <p className="text-nexus-gray mb-8">
              A $99/month subscription is required to access the Nexus AI platform. 
              Once subscribed, you can hire AI employees at their individual rates and start assigning tasks.
            </p>
            
            <Card className="glass border-0 mb-8">
              <CardContent className="p-6">
                <h3 className="text-xl font-bold text-white mb-4">What You Get</h3>
                <ul className="space-y-3 text-left">
                  <li className="flex items-center gap-3 text-nexus-gray">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    Access to 60+ specialized AI employees
                  </li>
                  <li className="flex items-center gap-3 text-nexus-gray">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    Hire employees at their listed rates ($150-600/mo each)
                  </li>
                  <li className="flex items-center gap-3 text-nexus-gray">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    Assign unlimited tasks to your team
                  </li>
                  <li className="flex items-center gap-3 text-nexus-gray">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    AI-powered task completion with real results
                  </li>
                  <li className="flex items-center gap-3 text-nexus-gray">
                    <CheckCircle className="w-5 h-5 text-green-400" />
                    Priority support and advanced analytics
                  </li>
                </ul>
              </CardContent>
            </Card>

            <div className="flex gap-4 justify-center">
              <Button 
                onClick={() => navigate('/checkout?plan=starter')}
                className="bg-nexus-gradient text-white px-8 py-6 text-lg"
              >
                <Sparkles className="w-5 h-5 mr-2" />
                Subscribe for $99/month
              </Button>
              <Button 
                onClick={() => navigate('/directory')}
                variant="outline"
                className="border-white/20 text-white hover:bg-white/10 px-8 py-6 text-lg"
              >
                Browse Employees
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Subscribed - show full dashboard
  return (
    <div className="min-h-screen bg-nexus-dark">
      {/* Header */}
      <header className="border-b border-white/5 bg-nexus-dark/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-nexus-gradient flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold text-white">Nexus AI</span>
              <Badge className="bg-green-500/20 text-green-400 ml-2">
                {currentPlan.name}
              </Badge>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <div className="text-sm text-white">{profile?.full_name || user?.email?.split('@')[0] || 'User'}</div>
                <div className="text-xs text-nexus-gray">{user?.email || ''}</div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/settings')}>
                <Settings className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Welcome back, {profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'User'}
          </h1>
          <p className="text-nexus-gray">
            Manage your AI team and track your tasks
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Button 
            onClick={() => navigate('/hire')}
            className="bg-nexus-gradient text-white h-16 text-lg font-semibold"
          >
            <Users className="w-5 h-5 mr-2" />
            Hire Employees
          </Button>
          <Button 
            onClick={() => navigate('/tasks/new')}
            className="bg-white/10 hover:bg-white/20 text-white h-16 text-lg font-semibold"
            disabled={hiredEmployees.length === 0}
          >
            <Plus className="w-5 h-5 mr-2" />
            Create Task
          </Button>
          <Button 
            onClick={() => navigate('/ai-playground')}
            className="bg-white/10 hover:bg-white/20 text-white h-16 text-lg font-semibold"
          >
            <Sparkles className="w-5 h-5 mr-2" />
            AI Playground
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-nexus-card border-white/5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-nexus-gray">Total Tasks</CardTitle>
              <ClipboardList className="w-4 h-4 text-nexus-cyan" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{stats.totalTasks}</div>
            </CardContent>
          </Card>

          <Card className="bg-nexus-card border-white/5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-nexus-gray">Completed</CardTitle>
              <CheckCircle className="w-4 h-4 text-green-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{stats.completedTasks}</div>
            </CardContent>
          </Card>

          <Card className="bg-nexus-card border-white/5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-nexus-gray">Hired Employees</CardTitle>
              <Users className="w-4 h-4 text-nexus-cyan" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{hiredEmployees.length}</div>
            </CardContent>
          </Card>

          <Card className="bg-nexus-card border-white/5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-nexus-gray">This Month</CardTitle>
              <TrendingUp className="w-4 h-4 text-nexus-cyan" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{stats.tasksThisMonth}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Hired Employees */}
          <Card className="bg-nexus-card border-white/5">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-white">Your Team</CardTitle>
              <Button 
                size="sm" 
                onClick={() => navigate('/hire')}
                className="bg-nexus-gradient text-white"
              >
                <Plus className="w-4 h-4 mr-1" />
                Hire
              </Button>
            </CardHeader>
            <CardContent>
              {hiredEmployees.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-12 h-12 text-nexus-gray mx-auto mb-4" />
                  <p className="text-nexus-gray mb-4">No employees hired yet</p>
                  <Button onClick={() => navigate('/hire')} className="bg-nexus-gradient text-white">
                    Hire Your First Employee
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {hiredEmployees.map((hired) => {
                    const employee = aiEmployees.find(e => e.id === hired.employee_id);
                    return (
                      <div key={hired.id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                        <div className="flex items-center gap-3">
                          <img 
                            src={employee?.image || `https://api.dicebear.com/7.x/adventurer/svg?seed=${hired.employee_id}`}
                            alt={employee?.name || hired.employee_id}
                            className="w-10 h-10 rounded-full"
                          />
                          <div>
                            <p className="text-white font-medium">{employee?.name || hired.employee_id}</p>
                            <p className="text-sm text-nexus-gray">{employee?.role || 'AI Employee'}</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/tasks/new?employee=${hired.employee_id}`)}
                          className="text-nexus-cyan hover:text-white"
                        >
                          Assign Task
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Tasks */}
          <Card className="bg-nexus-card border-white/5">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-white">Recent Tasks</CardTitle>
              <Button 
                size="sm" 
                onClick={() => navigate('/tasks/new')}
                variant="ghost"
                className="text-nexus-cyan hover:text-white"
                disabled={hiredEmployees.length === 0}
              >
                View All
              </Button>
            </CardHeader>
            <CardContent>
              {recentTasks.length === 0 ? (
                <div className="text-center py-8">
                  <ClipboardList className="w-12 h-12 text-nexus-gray mx-auto mb-4" />
                  <p className="text-nexus-gray mb-4">No tasks yet</p>
                  {hiredEmployees.length > 0 ? (
                    <Button onClick={() => navigate('/tasks/new')} className="bg-nexus-gradient text-white">
                      Create Your First Task
                    </Button>
                  ) : (
                    <p className="text-sm text-nexus-gray">Hire an employee first to create tasks</p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {recentTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(task.status)}
                        <div>
                          <p className="text-white font-medium">{task.title}</p>
                          <p className="text-sm text-nexus-gray">{task.employee_name}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={getStatusBadge(task.status)}>
                          {task.status}
                        </Badge>
                        <Button variant="ghost" size="sm" onClick={() => navigate(`/tasks/${task.id}`)}>
                          View
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
