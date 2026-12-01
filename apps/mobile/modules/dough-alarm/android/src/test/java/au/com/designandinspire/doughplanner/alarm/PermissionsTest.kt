package au.com.designandinspire.doughplanner.alarm

import android.app.Application
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.test.core.app.ApplicationProvider
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowAlarmManager

// Spec 008 T066 (FR-026, FR-027; contracts/alarm-module.md guarantee 1, research R4 and R6): what
// getPermissions reports on each Android version, the settings each Turn on button opens, and the
// inexact fallback on the plain rest-alert channel that never throws.
@RunWith(RobolectricTestRunner::class)
class PermissionsTest {
  private lateinit var context: Context
  private val app get() = shadowOf(context as Application)
  private val now = 1_795_000_000_000L

  @Before
  fun setUp() {
    context = ApplicationProvider.getApplicationContext()
    Store(context).cancelAll()
    DoughClock.now = { now }
    AlarmPermissions.forget(context)
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    shadowOf(context.notifications()).setNotificationsEnabled(true)
  }

  @After
  fun tearDown() {
    DoughClock.reset()
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
  }

  @Test
  @Config(sdk = [30])
  fun belowApi31ExactAlarmsAreAlwaysAllowed() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    val p = AlarmPermissions.read(context)
    assertEquals(true, p["exactAlarms"])
    assertEquals(true, p["fullScreen"])
    assertEquals("granted", p["notifications"])
  }

  @Test
  @Config(sdk = [33])
  fun belowApi34FullScreenIsAlwaysAllowed() {
    assertEquals(true, AlarmPermissions.read(context)["fullScreen"])
  }

  @Test
  @Config(sdk = [35])
  fun fromApi31ExactAlarmsFollowThePhone() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    assertEquals(false, AlarmPermissions.read(context)["exactAlarms"])
    ShadowAlarmManager.setCanScheduleExactAlarms(true)
    assertEquals(true, AlarmPermissions.read(context)["exactAlarms"])
  }

  @Test
  @Config(sdk = [33])
  fun fromApi33AlertsAreNotAskedUntilTheAppAsks() {
    assertEquals("not-asked", AlarmPermissions.read(context)["notifications"])
    AlarmPermissions.markAsked(context)
    assertEquals("denied", AlarmPermissions.read(context)["notifications"])
    app.grantPermissions("android.permission.POST_NOTIFICATIONS")
    assertEquals("granted", AlarmPermissions.read(context)["notifications"])
  }

  @Test
  @Config(sdk = [33])
  fun alertsTurnedOffInSettingsAreDenied() {
    app.grantPermissions("android.permission.POST_NOTIFICATIONS")
    shadowOf(context.notifications()).setNotificationsEnabled(false)
    assertEquals("denied", AlarmPermissions.read(context)["notifications"])
  }

  @Test
  @Config(sdk = [30])
  fun belowApi33AlertsTurnedOffAreDenied() {
    shadowOf(context.notifications()).setNotificationsEnabled(false)
    assertEquals("denied", AlarmPermissions.read(context)["notifications"])
  }

  @Test
  @Config(sdk = [35])
  fun turnOnAlarmsOpensTheExactAlarmSettingForThisApp() {
    AlarmPermissions.openExactAlarmSettings(context)
    val intent = app.nextStartedActivity
    assertEquals(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, intent.action)
    assertEquals("package:${context.packageName}", intent.dataString)
    assertTrue(intent.flags and Intent.FLAG_ACTIVITY_NEW_TASK != 0)
  }

  @Test
  @Config(sdk = [30])
  fun belowApi31ThereIsNoExactAlarmSettingToOpen() {
    AlarmPermissions.openExactAlarmSettings(context)
    assertNull(app.nextStartedActivity)
  }

  @Test
  @Config(sdk = [35])
  fun turnOnAlertsOpensThisAppsNotificationSettings() {
    AlarmPermissions.openNotificationSettings(context)
    val intent = app.nextStartedActivity
    assertEquals(Settings.ACTION_APP_NOTIFICATION_SETTINGS, intent.action)
    assertEquals(context.packageName, intent.getStringExtra(Settings.EXTRA_APP_PACKAGE))
    assertTrue(intent.flags and Intent.FLAG_ACTIVITY_NEW_TASK != 0)
  }

  @Test
  @Config(sdk = [35])
  fun theFullScreenSettingOpensForThisApp() {
    AlarmPermissions.openFullScreenSettings(context)
    val intent = app.nextStartedActivity
    assertEquals(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, intent.action)
    assertEquals("package:${context.packageName}", intent.dataString)
  }

  @Test
  @Config(sdk = [33])
  fun belowApi34ThereIsNoFullScreenSettingToOpen() {
    AlarmPermissions.openFullScreenSettings(context)
    assertNull(app.nextStartedActivity)
  }

  @Test
  @Config(sdk = [35])
  fun withoutExactAlarmsTheRestFallsBackToAnInexactAlertAndNeverThrows() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    AlarmScheduler(context, now = { now }).schedule(openRest(now), listOf(sealedLink))
    val alarm = context.alarmManager().scheduledAlarms.single()
    assertNull(alarm.alarmClockInfo)
    assertTrue(alarm.allowWhileIdle)
    assertEquals(now + 15 * MINUTE, alarm.triggerAtMs)

    DoughClock.now = { now + 15 * MINUTE }
    context.fire(AlarmReceiver.ACTION_ALARM)
    val alert = shadowOf(context.notifications()).getNotification(RingCycle.NOTIFICATION_ID)
    assertNotNull(alert)
    assertEquals(Channels.ALERT, alert!!.channelId)
    assertNull(alert.fullScreenIntent)
  }

  @Test
  @Config(sdk = [35])
  fun withNothingAllowedSchedulingStillSucceeds() {
    ShadowAlarmManager.setCanScheduleExactAlarms(false)
    shadowOf(context.notifications()).setNotificationsEnabled(false)
    AlarmScheduler(context, now = { now }).schedule(openRest(now), emptyList())
    assertEquals(1, context.alarmManager().scheduledAlarms.size)
    assertEquals("poolish-rest-open", Store(context).scheduledRest!!.stepId)
  }
}
