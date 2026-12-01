package au.com.designandinspire.doughplanner.alarm

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertNotNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

// Spec 008 T013: Robolectric runs, and gives the module an Android context to test against.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SmokeTest {
  @Test
  fun hasAnApplicationContext() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    assertNotNull(context.getSharedPreferences("dough-alarm-test", Context.MODE_PRIVATE))
  }
}
