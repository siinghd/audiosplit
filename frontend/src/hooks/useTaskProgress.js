import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { API_URL } from '../config/api';
import { useWebSocket } from './useWebSocket';

/**
 * Real-time task tracking with WebSocket + polling fallback.
 */
export const useTaskProgress = () => {
  const [tasks, setTasks] = useState({});
  const pollingRef = useRef(null);

  const handleWsMessage = useCallback((data) => {
    if (data.type === 'all_tasks') {
      setTasks(data.data || {});
    } else if (data.type === 'task_update' && data.task_id) {
      setTasks(prev => ({ ...prev, [data.task_id]: data.data }));
    }
  }, []);

  const { connected } = useWebSocket(handleWsMessage);

  // Fallback to polling if WebSocket is not connected
  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/tools/tasks`);
        setTasks(response.data);
      } catch (err) {
        // silent
      }
    };

    // Always fetch initially
    fetchTasks();

    if (!connected) {
      pollingRef.current = setInterval(fetchTasks, 2000);
    } else {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    }

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [connected]);

  const cancelTask = useCallback(async (taskId) => {
    try {
      await axios.delete(`${API_URL}/api/tools/cancel/${taskId}`);
      setTasks(prev => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
    } catch (err) {
      console.error('Failed to cancel task:', err);
    }
  }, []);

  const clearCompleted = useCallback(async () => {
    try {
      await axios.delete(`${API_URL}/api/tools/clear-completed`);
      setTasks(prev => {
        const filtered = {};
        Object.entries(prev).forEach(([id, task]) => {
          if (task.status === 'processing') {
            filtered[id] = task;
          }
        });
        return filtered;
      });
    } catch (err) {
      console.error('Failed to clear completed:', err);
    }
  }, []);

  const downloadResult = useCallback((taskId) => {
    window.open(`${API_URL}/api/tools/download/${taskId}`, '_blank');
  }, []);

  return { tasks, cancelTask, clearCompleted, downloadResult, wsConnected: connected };
};
