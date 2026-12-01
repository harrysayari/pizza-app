package au.com.designandinspire.doughplanner.alarm

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Spec 008 T011: the dough-alarm module, empty for now. contracts/alarm-module.md is its interface;
// T031 defines it in JavaScript and later tasks implement it here.
class DoughAlarmModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DoughAlarm")
  }
}
