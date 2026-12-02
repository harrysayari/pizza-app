package au.com.designandinspire.doughplanner.alarm

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

// Spec 011 contracts/start-alarm-module.md: `scheduleStartAlarm`'s argument from JavaScript.
class StartAlarmRecord : Record {
  @Field val at: Double = 0.0
  @Field val title: String = ""
  @Field val body: String = ""
  @Field val headsUpAt: Double? = null
  @Field val headsUpText: String? = null

  fun toRequest() = StartAlarmRequest(at.toLong(), title, body, headsUpAt?.toLong(), headsUpText)
}
