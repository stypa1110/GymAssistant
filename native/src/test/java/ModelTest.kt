package pl.gymassistant.mobile

import org.json.JSONArray
import java.time.LocalDate
import org.junit.Assert.*
import org.junit.Test
import java.io.File

class ModelTest {
    private val first=LocalDate.of(2026,12,21)
    private val entries=JSONArray(listOf(obj("Name" to "@forearm","Seconds" to 45,"Count" to 3)))
    private fun day(s:String)=obj("Name" to s,"Items" to entries)
    @Test fun scheduleChanges(){
        val plan=obj("Id" to "a","Days" to JSONArray(listOf(day("A"))),
            "StartsOn" to first.toString(),"Versions" to obj("2026-12-28" to day("B")))
        val p=obj("Plans" to JSONArray(listOf(plan)),"Week" to obj("Monday" to "a"),
            "Weeks" to obj("2027-01-04" to Obj()))
        assertNull(p.plan(first.minusWeeks(1)))
        assertEquals("A",p.plan(first)?.str("Name"))
        assertEquals("B",p.plan(first.plusWeeks(1))?.str("Name"))
        assertNull(p.plan(first.plusWeeks(2)))
    }
    @Test fun weightAndFrequency(){
        val p=profile(Obj(File("src/main/assets/catalog.json").readText())).put("Name","Test")
        assertEquals(29,p.rows("Exercises").size)
        assertTrue(p.rows("Exercises").find{it.str("Name")=="@forearm"}!!.optBoolean("Timed"))
        fun measure(day:String,kg:Int?)=obj("Date" to day,"Kg" to kg)
        p.put("Measures",JSONArray(listOf(measure("2026-12-22",78),measure("2026-12-21",79),measure("2026-12-23",null))))
        assertEquals("78",p.latestWeight())
        val s=obj("Name" to "A","Start" to "2026-12-21T12:00:00","Sets" to JSONArray(listOf(entries.getJSONObject(0),entries.getJSONObject(0))))
        p.put("History",JSONArray(listOf(s,s)))
        assertEquals(2,p.frequency(first)["abs"])
        assertTrue(p.frequency(first.plusWeeks(1)).isEmpty())
        val data=emptyData().put("People",JSONArray(listOf(p)))
        assertEquals("78",validate(data.copyJson()).rows("People").first().latestWeight())
    }
    @Test(expected=IllegalArgumentException::class) fun rejectUnsupportedBackup(){
        validate(emptyData().put("Version",9))
    }
}
