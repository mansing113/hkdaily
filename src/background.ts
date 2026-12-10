import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { fetchWarnings } from './api/weather';
import { checkWarnings } from './briefing';
import { loadSettings } from './store';

/**
 * 背景檢查天氣警告（需要 development build；Expo Go 唔支援背景任務，會靜靜咁略過）。
 * 系統會按電量／網絡決定幾時真正執行，最快約 15 分鐘一次。
 */
export const WARNING_TASK = 'hkdaily-warning-check';

try {
  TaskManager.defineTask(WARNING_TASK, async () => {
    try {
      const settings = await loadSettings();
      if (!settings.warningNotifyEnabled) return BackgroundTask.BackgroundTaskResult.Success;
      const warnings = await fetchWarnings(settings.lang);
      await checkWarnings(warnings, { lang: settings.lang, enabled: true });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (e) {
      console.warn('warning task', e);
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
} catch (e) {
  console.warn('defineTask unavailable', e);
}

export async function syncWarningTask(enabled: boolean) {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    const registered = await TaskManager.isTaskRegisteredAsync(WARNING_TASK);
    if (enabled && !registered) await BackgroundTask.registerTaskAsync(WARNING_TASK, { minimumInterval: 15 });
    if (!enabled && registered) await BackgroundTask.unregisterTaskAsync(WARNING_TASK);
  } catch (e) {
    console.warn('background task', e);
  }
}
