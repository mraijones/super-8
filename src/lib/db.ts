import { supabase } from './supabaseClient';

export interface HiredEmployee {
  id: string;
  user_id: string;
  employee_id: string;
  hired_at: string;
  status: string;
  monthly_rate: number | null;
}

export interface Task {
  id: string;
  user_id: string;
  employee_id: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  result: any;
  run_mode: string;
  created_at: string;
  updated_at: string;
}

// Hire an AI employee
export async function hireEmployee(userId: string, employeeId: string, monthlyRate?: number): Promise<HiredEmployee | null> {
  if (!supabase) return null;
  
  // Calculate lock_in_expiry (30 days from now)
  const lockInExpiry = new Date();
  lockInExpiry.setDate(lockInExpiry.getDate() + 30);
  
  const { data, error } = await supabase
    .from('hired_employees')
    .insert([{
      user_id: userId,
      employee_id: employeeId,
      monthly_rate: monthlyRate,
      status: 'active',
      lock_in_expiry: lockInExpiry.toISOString()
    }])
    .select()
    .single();

  if (error) {
    console.error('Error hiring employee:', error);
    throw error;
  }
  return data;
}

// Get user's hired employees
export async function getHiredEmployees(userId: string): Promise<HiredEmployee[]> {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('hired_employees')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('hired_at', { ascending: false });

  if (error) {
    console.error('Error fetching hired employees:', error);
    return [];
  }
  return data || [];
}

// Fire an AI employee
export async function fireEmployee(userId: string, employeeId: string): Promise<boolean> {
  if (!supabase) return false;
  
  const { error } = await supabase
    .from('hired_employees')
    .update({ status: 'fired' })
    .eq('user_id', userId)
    .eq('employee_id', employeeId);

  if (error) {
    console.error('Error firing employee:', error);
    return false;
  }
  return true;
}

// Create a task
export async function createTask(
  userId: string,
  employeeId: string,
  title: string,
  description: string,
  priority: string = 'medium',
  runMode: string = 'auto'
): Promise<Task | null> {
  if (!supabase) return null;
  
  const { data, error } = await supabase
    .from('tasks')
    .insert([{
      user_id: userId,
      employee_id: employeeId,
      title,
      description,
      priority,
      run_mode: runMode,
      status: 'pending'
    }])
    .select()
    .single();

  if (error) {
    console.error('Error creating task:', error);
    throw error;
  }
  return data;
}

// Get user's tasks
export async function getTasks(userId: string, limit: number = 10): Promise<Task[]> {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching tasks:', error);
    return [];
  }
  return data || [];
}

// Get a single task
export async function getTask(taskId: string): Promise<Task | null> {
  if (!supabase) return null;
  
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', taskId)
    .single();

  if (error) {
    console.error('Error fetching task:', error);
    return null;
  }
  return data;
}

// Update subscription status
export async function updateSubscriptionStatus(
  userId: string,
  tier: string,
  status: string,
  stripeCustomerId?: string,
  subscriptionId?: string
): Promise<boolean> {
  if (!supabase) return false;
  
  const { error } = await supabase
    .from('profiles')
    .update({
      subscription_tier: tier,
      subscription_status: status,
      stripe_customer_id: stripeCustomerId,
      subscription_id: subscriptionId,
      updated_at: new Date().toISOString()
    })
    .eq('id', userId);

  if (error) {
    console.error('Error updating subscription:', error);
    return false;
  }
  return true;
}

// Validate discount code
export async function validateDiscountCode(code: string): Promise<{ valid: boolean; discountPercent: number }> {
  if (!supabase) return { valid: false, discountPercent: 0 };
  
  const { data, error } = await supabase
    .from('discount_codes')
    .select('*')
    .eq('code', code.toUpperCase())
    .eq('is_active', true)
    .single();

  if (error || !data) {
    return { valid: false, discountPercent: 0 };
  }

  // Check if max uses reached
  if (data.max_uses && data.current_uses >= data.max_uses) {
    return { valid: false, discountPercent: 0 };
  }

  // Check if expired
  if (data.valid_until && new Date(data.valid_until) < new Date()) {
    return { valid: false, discountPercent: 0 };
  }

  return { valid: true, discountPercent: data.discount_percent };
}

// Apply discount code
export async function applyDiscountCode(code: string): Promise<boolean> {
  if (!supabase) return false;
  
  const { error } = await supabase
    .from('discount_codes')
    .update({ current_uses: supabase.rpc('increment_uses') })
    .eq('code', code.toUpperCase());

  // Simpler update - just increment by 1
  const { error: updateError } = await supabase.rpc('increment_discount_uses', { code_to_update: code.toUpperCase() });
  
  return !updateError;
}

// Get AI employees from database
export async function getAIEmployees() {
  if (!supabase) return [];
  
  const { data, error } = await supabase
    .from('ai_employees')
    .select('*');

  if (error) {
    console.error('Error fetching AI employees:', error);
    return [];
  }
  return data || [];
}

// Process a task with Gemini AI
export async function processTaskWithAI(taskId: string, employeeName: string, employeeRole: string, title: string, description: string): Promise<string> {
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;
  
  if (!geminiKey) {
    throw new Error('Gemini API key not configured');
  }

  const prompt = `You are ${employeeName}, an AI ${employeeRole}. 
A user has assigned you the following task:

**Task Title:** ${title}

**Task Description:** ${description}

Please complete this task professionally and provide a detailed response. Be helpful, thorough, and deliver quality work as if you were a real employee.`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        }
      })
    });

    if (!response.ok) {
      throw new Error('Failed to get AI response');
    }

    const data = await response.json();
    const result = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
    
    // Update task with result
    if (supabase) {
      await supabase
        .from('tasks')
        .update({ 
          status: 'done', 
          result: { output: result, completed_at: new Date().toISOString() }
        })
        .eq('id', taskId);
    }
    
    return result;
  } catch (error) {
    // Mark task as failed
    if (supabase) {
      await supabase
        .from('tasks')
        .update({ status: 'failed', result: { error: String(error) } })
        .eq('id', taskId);
    }
    throw error;
  }
}
