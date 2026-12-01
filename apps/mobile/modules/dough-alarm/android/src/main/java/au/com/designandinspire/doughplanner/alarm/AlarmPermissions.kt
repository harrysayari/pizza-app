package au.com.designandinspire.doughplanner.alarm

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings

// Spec 008 Story 5 (FR-026, FR-027; research R4 and R6): what the phone allows, and the settings
// each Turn on button opens. Alerts are "not-asked" on Android 13 and later until the app has asked
// for POST_NOTIFICATIONS once (remembered here); below 13 they are on unless turned off.
object AlarmPermissions {
  private const val PREFS = "dough-alarm-permissions"
  private const val ASKED = "notificationsAsked"
  const val POST_NOTIFICATIONS = "android.permission.POST_NOTIFICATIONS"

  /** contracts/alarm-module.md `Permissions`. */
  fun read(context: Context): Map<String, Any> {
    val nm = context.getSystemService(NotificationManager::class.java)
    val runtime = Build.VERSION.SDK_INT < 33 ||
      context.checkSelfPermission(POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    val notifications = when {
      runtime && nm.areNotificationsEnabled() -> "granted"
      Build.VERSION.SDK_INT >= 33 && !runtime && !asked(context) -> "not-asked"
      else -> "denied"
    }
    return mapOf(
      "notifications" to notifications,
      "exactAlarms" to AlarmScheduler.canScheduleExact(context),
      "fullScreen" to (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent()),
    )
  }

  /** True when POST_NOTIFICATIONS needs the phone's prompt (Android 13 and later, not granted). */
  fun needsPrompt(context: Context): Boolean =
    Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED

  private fun asked(context: Context): Boolean = prefs(context).getBoolean(ASKED, false)

  fun markAsked(context: Context) = prefs(context).edit().putBoolean(ASKED, true).apply()

  /** Tests: the next read is as on a fresh install. (The phone remembers a refusal, so this does too.) */
  fun forget(context: Context) = prefs(context).edit().clear().apply()

  /** Turn on alarms: Alarms & reminders for this app (Android 12 and later; nothing to open below). */
  fun openExactAlarmSettings(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    open(context, Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")))
  }

  /** Full-screen alarms for this app (Android 14 and later; always allowed below). */
  fun openFullScreenSettings(context: Context) {
    if (Build.VERSION.SDK_INT < 34) return
    open(context, Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}")))
  }

  /** Turn on alerts once the phone will not ask again: this app's notification settings. */
  fun openNotificationSettings(context: Context) {
    open(context, Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName))
  }

  private fun open(context: Context, intent: Intent) {
    val launch = intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(launch)
    } catch (_: ActivityNotFoundException) {
      // A phone without this settings page: fall back to the app's own settings page.
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }
  }

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
