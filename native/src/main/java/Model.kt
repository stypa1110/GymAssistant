package pl.gymassistant.mobile

import org.json.*
import java.time.*
import java.util.UUID

typealias Obj = JSONObject
fun obj(vararg pairs:Pair<String,Any?>) = Obj().apply { pairs.forEach { put(it.first,it.second) } }
fun Obj.str(k:String) = if(isNull(k)) "" else optString(k)
fun Obj.rows(k:String):List<Obj> {
    val a=optJSONArray(k) ?: return emptyList()
    return List(a.length()){a.getJSONObject(it)}
}
fun Obj.ids():List<String> = optJSONArray("MuscleIds")?.let { a -> List(a.length()){a.getString(it)} }.orEmpty()
fun Obj.copyJson()=Obj(toString())
fun Obj.effective(key:String,date:LocalDate):Obj? {
    val versions=optJSONObject(key) ?: return null
    return versions.keys().asSequence().filter{it<=date.toString()}.maxOrNull()?.let { versions.getJSONObject(it) }
}
fun Obj.day(date:LocalDate)=effective("Versions",date) ?: rows("Days").first()
fun Obj.week(date:LocalDate)=effective("Weeks",date) ?: optJSONObject("Week") ?: Obj()
fun LocalDate.key()=dayOfWeek.name.lowercase().replaceFirstChar { it.uppercase() }
fun LocalDate.monday()=minusDays(dayOfWeek.value-1L)
fun Obj.plan(date:LocalDate):Obj? {
    val id=week(date).str(date.key())
    return rows("Plans").find { it.str("Id")==id && it.str("StartsOn")<=date.toString() }?.day(date)
}
fun Obj.sessions(date:LocalDate)=rows("History").filter{it.str("Start").startsWith(date.toString())}
fun Obj.latestWeight()=rows("Measures").filter{!it.isNull("Kg")}.sortedBy{it.str("Date")}.lastOrNull()?.str("Kg") ?: str("Weight")
fun Obj.frequency(date:LocalDate):Map<String,Int> {
    val week=date.monday()
    return (0L..6L).flatMap { sessions(week.plusDays(it)) }.flatMap { session ->
        session.rows("Sets").flatMap { s ->
            if(s.isNull("MuscleIds"))rows("Exercises").find{it.str("Name")==s.str("Name")}?.ids().orEmpty() else s.ids()
        }.distinct()
    }.groupingBy{it}.eachCount()
}
fun Obj.replaceRow(key:String,index:Int,row:Obj?) {
    val list=rows(key).toMutableList()
    if(row==null)list.removeAt(index) else if(index<0)list.add(row) else list[index]=row
    put(key,JSONArray(list))
}
fun emptyData()=obj("Version" to 2,"Language" to "auto","Theme" to "dark","People" to JSONArray())
fun profile(catalog:Obj):Obj {
    val groups=catalog.getJSONObject("groups")
    val names=groups.keys().asSequence().toList()
    val exercises=names.map { obj("Name" to "@$it","Timed" to (it in listOf("forearm","run","bike","walk")),"MuscleIds" to groups.getJSONArray(it)) }
    val muscles=exercises.flatMap{it.ids()}.distinct().map { obj("Name" to "@$it","Id" to it) }
    return obj("Exercises" to JSONArray(exercises),"Muscles" to JSONArray(muscles),"CatalogEnriched" to true,
        "Week" to Obj(),"Weeks" to Obj(),"Plans" to JSONArray(),"Measures" to JSONArray(),"History" to JSONArray(),"Custom" to JSONArray())
}
fun validate(data:Obj):Obj {
    require(data.getInt("Version")==2)
    data.getJSONArray("People")
    for(p in data.rows("People")){
        require(p.str("Name").isNotBlank())
        if(p.str("BirthDate").isNotEmpty())LocalDate.parse(p.str("BirthDate"))
        for(k in listOf("Plans","History","Measures","Exercises","Muscles"))p.rows(k)
        for(plan in p.rows("Plans")){
            require(plan.str("Id").isNotBlank() && plan.rows("Days").isNotEmpty())
            val versions=plan.optJSONObject("Versions") ?: Obj()
            for(day in plan.rows("Days")+versions.keys().asSequence().map{LocalDate.parse(it);versions.getJSONObject(it)}.toList()){
                require(day.rows("Items").isNotEmpty())
                day.rows("Items").forEach { require(it.getInt("Count") in 1..100 && it.str("Name").isNotBlank()) }
            }
        }
        p.rows("History").forEach { LocalDate.parse(it.str("Start").take(10));it.rows("Sets").forEach { s->s.ids() } }
        p.rows("Measures").forEach { LocalDate.parse(it.str("Date").take(10)) }
        p.rows("Exercises").forEach { it.ids() }
    }
    return data
}
fun uid()=UUID.randomUUID().toString()
