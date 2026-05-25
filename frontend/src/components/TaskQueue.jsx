import { useTaskProgress } from '../hooks/useTaskProgress';
import { formatBytes } from '../utils/format';
import { Download, X, Loader } from 'lucide-react';

const TaskQueue = () => {
  const { tasks, cancelTask, clearCompleted, downloadResult, wsConnected } = useTaskProgress();

  const taskList = Object.entries(tasks);
  const activeTasks = taskList.filter(([, t]) => t.status === 'processing').length;
  const completedTasks = taskList.filter(([, t]) => t.status === 'completed').length;

  if (taskList.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-zinc-900">Tasks</h3>
          {activeTasks > 0 && (
            <span className="status-badge status-processing">
              <Loader className="w-2.5 h-2.5 spinner" />
              {activeTasks}
            </span>
          )}
          {wsConnected && <span className="w-1.5 h-1.5 rounded-full bg-green-500" title="Connected" />}
        </div>
        {completedTasks > 0 && (
          <button onClick={clearCompleted} className="text-xs text-zinc-400 hover:text-zinc-700">
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
        {taskList
          .sort(([, a], [, b]) => {
            const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
            const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
            return dateB - dateA;
          })
          .map(([id, task]) => (
            <div key={id} className={`task-card p-3 ${
              task.status === 'processing' ? 'task-processing' :
              task.status === 'completed' ? 'task-completed' :
              task.status === 'failed' ? 'task-failed' : ''
            }`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-zinc-900 truncate flex-1 mr-2">{task.filename}</span>
                <span className={`status-badge ${
                  task.status === 'completed' ? 'status-completed' :
                  task.status === 'failed' ? 'status-failed' :
                  task.status === 'cancelled' ? 'status-cancelled' :
                  'status-processing'
                }`}>
                  {task.status}
                </span>
              </div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] text-zinc-400">{task.type}</p>
                <p className="text-[11px] text-zinc-400">
                  {task.created_at
                    ? new Date(task.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : ''}
                </p>
              </div>
              {task.status === 'processing' && (
                <>
                  <div className="progress-track h-1 mb-1.5">
                    <div className="progress-fill" style={{ width: `${task.progress}%` }} />
                  </div>
                  <div className="flex items-center justify-between">
                    {task.original_size && (
                      <p className="text-[11px] text-zinc-400">{formatBytes(task.original_size)}</p>
                    )}
                    <button onClick={() => cancelTask(id)} className="text-[11px] text-zinc-400 hover:text-red-500">
                      Cancel
                    </button>
                  </div>
                </>
              )}
              {task.status === 'completed' && (
                <>
                  {(task.original_size || task.output_size) && (
                    <div className="flex items-center gap-1.5 text-[11px] mb-2 text-zinc-400">
                      <span>{formatBytes(task.original_size)}</span>
                      <span>&rarr;</span>
                      <span className={task.output_size < task.original_size ? 'text-green-600' : 'text-zinc-600'}>
                        {formatBytes(task.output_size)}
                      </span>
                      {task.original_size && task.output_size && (
                        <span className={task.output_size < task.original_size ? 'text-green-600' : 'text-zinc-600'}>
                          ({task.output_size < task.original_size ? '-' : '+'}{Math.abs(Math.round((1 - task.output_size / task.original_size) * 100))}%)
                        </span>
                      )}
                    </div>
                  )}
                  <button onClick={() => downloadResult(id)} className="download-btn">
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </>
              )}
              {task.status === 'failed' && (
                <p className="text-[11px] text-red-500 mt-1">{task.error}</p>
              )}
            </div>
          ))}
      </div>
    </div>
  );
};

export default TaskQueue;
