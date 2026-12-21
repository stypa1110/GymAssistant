package pl.gymassistant.mobile

import android.app.Application
import android.os.Bundle
import android.util.AtomicFile
import android.net.Uri
import android.widget.Toast
import androidx.activity.*
import androidx.activity.compose.*
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.*
import java.io.File
import java.time.*
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.*
import org.json.JSONArray

@Composable fun Field(label:String,value:String,numeric:Boolean=false,modifier:Modifier=Modifier,change:(String)->Unit){
    OutlinedTextField(value,{v->if(!numeric||v.length<=9 && v.all{it.isDigit()||it=='.'||it==','})change(v.replaceIfNumeric(numeric))},
        modifier.fillMaxWidth(),label={Text(label,maxLines=1,overflow=TextOverflow.Ellipsis)},singleLine=true,
        shape=RoundedCornerShape(14.dp),keyboardOptions=KeyboardOptions(keyboardType=if(numeric)KeyboardType.Decimal else KeyboardType.Text))
}
fun String.replaceIfNumeric(n:Boolean)=if(n)replace(',','.') else this
fun Obj.number(k:String,max:Double=1000000.0,zero:Boolean=false):Double?{
    if(str(k).isBlank())return null
    return str(k).toDouble().also{require(it<=max && (it>0||zero&&it==0.0))}
}
fun Obj.whole(k:String,max:Int)=str(k).toInt().also{require(it in 1..max)}
fun Obj.clean(keys:List<String>)=apply{keys.forEach{remove(it)}}
fun Gym.remove(e:Editor){
    if(e.kind=="People"){
        val next=data.copyJson()
        next.replaceRow("People",e.i,null)
        save(next){select(0)}
    }else update{p->
        val id=e.row.str("Id")
        when(e.kind){
            "Plans"->{
                val weeks=p.optJSONObject("Weeks") ?: Obj()
                (listOf(p.optJSONObject("Week") ?: Obj())+weeks.keys().asSequence().map{weeks.getJSONObject(it)}.toList()).forEach{w->
                    w.keys().asSequence().filter{w.str(it)==id}.toList().forEach{w.remove(it)}
                }
            }
            "Muscles"->p.rows("Exercises").forEach{it.put("MuscleIds",JSONArray(it.ids()-id))}
            "Version"->{p.rows("Plans")[e.i].getJSONObject("Versions").remove(e.row.str("_date"));return@update}
        }
        p.replaceRow(e.kind,e.i,null)
    }
}
fun Gym.commit(e:Editor,draft:Obj){
    val x=draft.copyJson()
    val next=data.copyJson()
    val kind=e.kind
    val name=x.str("Name").trim()
    if(kind!="Measures")require(name.isNotEmpty())
    if(kind=="People"){
        require(next.rows("People").withIndex().none{it.index!=e.i && it.value.str("Name").equals(name,true)})
        x.put("Name",name)
        val birth=x.str("BirthDate").takeIf{it.isNotBlank()}?.let{LocalDate.parse(it)}
        if(birth!=null)require(birth<=LocalDate.now() && Period.between(birth,LocalDate.now()).years<=130)
        x.put("BirthDate",birth?.toString()).remove("Age")
        x.put("Weight",x.number("Weight",1000.0)).put("Height",x.number("Height",300.0))
        next.replaceRow(kind,e.i,x)
        save(next){select(if(e.i<0)next.rows("People").lastIndex else e.i)}
        return
    }
    val p=next.rows("People")[index]
    val key=if(kind=="Version")"Plans" else kind
    when(kind){
        "Exercises","Muscles"->{
            require(p.rows(kind).withIndex().none{it.index!=e.i && this.name(it.value).equals(name,true)})
            x.put("Name",if(e.i>=0 && this.name(e.row)==name)e.row.str("Name") else "~$name")
            if(kind=="Exercises"){
                x.put("Timed",x.optBoolean("Timed"))
                x.put("MuscleIds",JSONArray(x.ids()))
            }
        }
        "Plans","Version","Free"->{
            val items=x.rows("Items")
            require(items.isNotEmpty())
            items.forEach{item->
                item.put("Count",item.whole("Count",100))
                if(item.optBoolean("_timed"))item.put("Seconds",requireNotNull(item.number("_goal"))).clean(listOf("Min","Max"))
                else{val reps=item.whole("_goal",100000);item.put("Min",reps).put("Max",reps).remove("Seconds")}
                item.clean(listOf("_timed","_goal"))
                if(p.rows("Exercises").none{it.str("Name")==item.str("Name")} && item.optBoolean("_new")){
                    p.replaceRow("Exercises",-1,obj("Name" to item.str("Name"),"Timed" to !item.isNull("Seconds"),"MuscleIds" to JSONArray()))
                }
                item.remove("_new")
            }
            val day=obj("Name" to name,"Items" to JSONArray(items))
            if(kind=="Free"){
                val fresh=p.rows("Exercises").filter{a->person?.rows("Exercises")?.none{it.str("Name")==a.str("Name")}==true}
                train(day)
                editor?.row?.put("_fresh",JSONArray(fresh))
                return
            }
            val plan=if(kind=="Version")p.rows("Plans")[e.i] else x
            if(kind=="Version"){
                val versions=plan.optJSONObject("Versions") ?: Obj()
                val date=x.str("_date")
                require(!versions.has(date)||e.row.str("_date")==date)
                val old=e.row.str("_date")
                if(old!=date && versions.has(old))versions.remove(old)
                plan.put("Versions",versions.put(date,day))
                this.date=LocalDate.parse(date)
            }else{
                require(p.rows("Plans").withIndex().none{it.index!=e.i && it.value.str("Name").equals(name,true)})
                plan.put("Name",name).put("Days",JSONArray(listOf(day))).clean(listOf("Items","_date"))
                if(plan.str("StartsOn").isBlank())plan.remove("StartsOn")
                if(plan.isNull("Versions"))plan.put("Versions",Obj())
            }
            p.replaceRow("Plans",e.i,plan)
            save(next)
            return
        }
        "Measures"->{
            require(measures.any{x.str(it).isNotBlank()})
            measures.forEach{x.put(it,x.number(it,1000.0))}
            x.put("Date",x.str("Date").take(10)+"T00:00:00")
        }
        "History"->{
            x.rows("_fresh").forEach{p.replaceRow("Exercises",-1,it)}
            x.remove("_fresh")
            val sets=mutableListOf<Obj>()
            x.rows("_groups").forEachIndexed{i,group->
                val timed=group.optBoolean("_timed")
                group.rows("_rows").forEachIndexed{j,r->
                    val field=if(timed)"Seconds" else "Reps"
                    if(r.str(field).isNotBlank()||!r.isNull("Km")){
                        if(r.str(field).isNotBlank())r.put(field,if(timed)requireNotNull(r.number(field)) else r.whole(field,100000))
                        else r.remove(field)
                        if(!timed)r.put("Kg",(if(group.optBoolean("_same"))group else r).number("Kg",zero=true))
                        r.put("Name",group.str("Name"))
                        if(!x.isNull("Targets"))r.put("TargetIndex",i).put("SetIndex",j)
                        if(r.isNull("MuscleIds"))r.put("MuscleIds",JSONArray(p.rows("Exercises").find{it.str("Name")==group.str("Name")}?.ids().orEmpty()))
                        sets.add(r)
                    }
                }
            }
            require(sets.isNotEmpty())
            x.put("Sets",JSONArray(sets)).remove("_groups")
            val minutes=((System.currentTimeMillis()-x.optLong("_started"))/60000+1).coerceIn(1,1440)
            x.put("Minutes",if(x.str("Minutes").isBlank())minutes else x.whole("Minutes",1440)).remove("_started")
            x.put("Rating",x.whole("Rating",10))
        }
    }
    p.replaceRow(key,e.i,x)
    save(next){if(key=="History")tab=2}
}
fun prepare(g:Gym,e:Editor):Obj {
    val x=e.row.copyJson()
    when(e.kind){
        "Exercises","Muscles"->x.put("Name",g.name(x))
        "Plans","Version","Free"->{
            val day=if(e.kind=="Version")x.day(LocalDate.parse(x.str("_date"))) else x.rows("Days").firstOrNull()
            x.put("Name",day?.str("Name").orEmpty())
            x.put("Items",JSONArray(day?.rows("Items").orEmpty().map{item->
                item.put("_timed",!item.isNull("Seconds")).put("_goal",item.str("Seconds").ifBlank{item.str("Max").ifBlank{item.str("Min")}})
            }))
        }
        "History"->{
            val sets=x.rows("Sets")
            val groups=if(x.isNull("Targets"))sets.groupBy{it.str("Name")}.map{(n,rows)->
                obj("Name" to n,"_rows" to JSONArray(rows),"_timed" to !rows.first().isNull("Seconds"))
            }else x.rows("Targets").mapIndexed{i,t->
                val rows=List(t.getInt("Count")){j->sets.find{it.optInt("TargetIndex")==i && it.optInt("SetIndex")==j} ?: Obj()}
                obj("Name" to t.str("Name"),"_rows" to JSONArray(rows),"_timed" to !t.isNull("Seconds"),"_goal" to t.goal())
            }
            x.put("_groups",JSONArray(groups)).put("_started",System.currentTimeMillis())
        }
    }
    return x
}
@Composable fun EditorScreen(g:Gym,e:Editor){
    val x=remember(e){e.draft ?: prepare(g,e).also{e.draft=it}}
    val rev=e.revision
    var error by remember{mutableStateOf(false)}
    fun changed(){e.revision++;error=false}
    fun close(){if(e.revision==0)g.editor=null else g.confirm=g.t("Odrzucić zmiany?","Discard changes?") to {g.editor=null}}
    BackHandler{if(!g.busy)close()}
    val kind=e.kind
    val p=g.person
    val title=when(kind){
        "History"->x.str("Name")
        "Free"->g.t("Trening bez planu","Unplanned workout")
        "Plans"->g.t("Plan treningowy","Training plan")
        "Version"->g.t("Wersja planu","Plan revision")
        "Exercises"->g.t("Ćwiczenie","Exercise")
        "Muscles"->g.t("Partia mięśniowa","Muscle group")
        "Measures"->g.t("Pomiary","Measurements")
        else->g.t("Profil","Profile")
    }
    Column(Modifier.widthIn(max=640.dp).fillMaxSize().padding(horizontal=16.dp)){
        Row(verticalAlignment=Alignment.CenterVertically){
            IconButton(onClick={close()}){Icon(Icons.Default.Close,g.t("Zamknij","Close"))}
            Text(title,Modifier.weight(1f),fontSize=21.sp,fontWeight=FontWeight.Bold,maxLines=2,overflow=TextOverflow.Ellipsis)
            if(e.i>=0 && (kind!="Version"||e.row.optJSONObject("Versions")?.has(e.row.str("_date"))==true))
                IconButton(onClick={g.confirm=g.t("Usunąć ten wpis?","Delete this entry?") to {g.remove(e)}}){
                    Icon(Icons.Default.Delete,g.t("Usuń","Delete"),tint=colors.error)
                }
        }
        Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(12.dp)){
            @Composable fun field(k:String,label:String,num:Boolean=false){
                Field(label,remember(rev,k){x.str(k)},num){x.put(k,it);changed()}
            }
            @Composable fun dateField(k:String,label:String,optional:Boolean=false){
                Row(verticalAlignment=Alignment.CenterVertically){
                    Text(label,Modifier.weight(1f))
                    val date=remember(rev,k){x.str(k)}.take(10).takeIf{it.isNotBlank()}?.let{LocalDate.parse(it)}
                    if(optional && date==null)TextButton(onClick={x.put(k,LocalDate.now().toString());changed()}){Text(g.t("Ustaw","Set"))}
                    else DateButton(g,date ?: LocalDate.now()){x.put(k,it.toString()+x.str(k).drop(10));changed()}
                    if(optional && date!=null)IconButton(onClick={x.remove(k);changed()}){Icon(Icons.Default.Clear,g.t("Wyczyść","Clear"))}
                }
            }
            if(kind !in listOf("History","Measures"))field("Name",if(kind=="People")g.t("Imię","First name") else g.t("Nazwa","Name"))
            when(kind){
                "People"->{
                    dateField("BirthDate",g.t("Data urodzenia","Date of birth"),true)
                    field("Height",g.t("Wzrost (cm)","Height (cm)"),true)
                    if(x.rows("Measures").any{!it.isNull("Kg")})Hint(g.t("Ostatni pomiar: ","Last measurement: ")+x.latestWeight()+" kg")
                    else field("Weight",g.t("Masa (kg)","Weight (kg)"),true)
                }
                "Measures"->{
                    dateField("Date",g.t("Data","Date"))
                    measures.forEachIndexed{i,k->field(k,g.metrics()[i]+if(i==0)" (kg)" else " (cm)",true)}
                    field("Notes",g.t("Notatki","Notes"))
                }
                "Exercises"->{
                    Row(verticalAlignment=Alignment.CenterVertically){
                        Text(g.t("Czas w sekundach","Time in seconds"),Modifier.weight(1f))
                        Switch(remember(rev){x.optBoolean("Timed")},{x.put("Timed",it);changed()})
                    }
                    Title(g.t("Partie mięśniowe","Muscle groups"))
                    p?.rows("Muscles")?.forEach{m->
                        val id=m.str("Id")
                        val checked=remember(rev,id){id in x.ids()}
                        Row(Modifier.fillMaxWidth().clickable{x.put("MuscleIds",JSONArray(if(checked)x.ids()-id else x.ids()+id));changed()}.heightIn(min=48.dp),verticalAlignment=Alignment.CenterVertically){
                            Checkbox(checked,null);Text(g.name(m),Modifier.padding(start=12.dp))
                        }
                    }
                }
                "Plans","Version","Free"->{
                    if(kind=="Plans")dateField("StartsOn",g.t("Start planu","Start date"),true)
                    else if(kind=="Version")dateField("_date",g.t("Obowiązuje od","Effective from"))
                    PlanFields(g,x,rev){changed()}
                }
                "History"->{
                    dateField("Start",g.t("Trening","Workout"))
                    RestTimer(g,e)
                    WorkoutFields(g,x,rev){changed()}
                    field("Minutes",g.t("Minuty (puste = automatycznie)","Minutes (blank = automatic)"),true)
                    field("Rating",g.t("Ocena 1–10","Rating 1–10"),true)
                    field("Notes",g.t("Notatki","Notes"))
                }
            }
            Spacer(Modifier.height(6.dp))
        }
        if(error)Text(when(kind){
            "History"->g.t("Uzupełnij co najmniej jedną serię i sprawdź ocenę.","Enter a set and check your rating.")
            "Plans","Version","Free"->g.t("Sprawdź nazwę, datę, serie i cel każdego ćwiczenia.","Check name, date, sets and targets.")
            else->g.t("Sprawdź wartości i powtarzające się nazwy.","Check values and duplicate names.")
        },color=colors.error)
        Action(if(kind=="Free")g.t("Rozpocznij","Start") else if(kind=="History")g.t("Zapisz trening","Save workout") else g.t("Zapisz","Save"),!g.busy){
            runCatching{g.commit(e,x)}.onFailure{error=true}
        }
        Spacer(Modifier.height(10.dp))
    }
}
@Composable fun PlanFields(g:Gym,x:Obj,revision:Int,change:()->Unit){
    var query by remember{mutableStateOf("")}
    var show by remember{mutableStateOf(false)}
    val items=remember(revision){x.rows("Items")}
    fun add(n:String,timed:Boolean,fresh:Boolean){
        x.replaceRow("Items",-1,obj("Name" to n,"_timed" to timed,"Count" to 3,"_goal" to if(timed)30 else 10,"_new" to fresh))
        show=false;query="";change()
    }
    items.forEachIndexed{i,item->key(item){
        Panel{
            Row(verticalAlignment=Alignment.CenterVertically){
                Text(g.name(item),Modifier.weight(1f),fontWeight=FontWeight.Bold)
                if(i>0)IconButton(onClick={
                    val list=items.toMutableList()
                    list.add(i-1,list.removeAt(i));x.put("Items",JSONArray(list));change()
                }){Icon(Icons.Default.KeyboardArrowUp,g.t("W górę","Move up"))}
                IconButton(onClick={x.replaceRow("Items",i,null);change()}){Icon(Icons.Default.Close,g.t("Usuń","Remove"))}
            }
            Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){
                Field(g.t("Serie","Sets"),remember(revision){item.str("Count")},true,Modifier.weight(1f)){item.put("Count",it);change()}
                Field(if(item.optBoolean("_timed"))g.t("Sekundy","Seconds") else g.t("Powtórzenia","Reps"),remember(revision){item.str("_goal")},true,Modifier.weight(1f)){item.put("_goal",it);change()}
            }
        }
    }}
    OutlinedButton(onClick={show=true},modifier=Modifier.fillMaxWidth()){Text(g.t("+ Dodaj ćwiczenie","+ Add exercise"))}
    if(show)AlertDialog(onDismissRequest={show=false},title={Title(g.t("Wybierz ćwiczenie","Choose exercise"))},text={
        Column{
            Field(g.t("Szukaj lub wpisz nazwę","Search or type a name"),query){query=it}
            val ex=g.person!!.rows("Exercises")
            val q=query.trim()
            if(q.isNotEmpty() && ex.none{g.name(it).equals(q,true)}){
                Line(g.t("Dodaj · powtórzenia","Add · reps")){add("~$q",false,true)}
                Line(g.t("Dodaj · sekundy","Add · seconds")){add("~$q",true,true)}
            }
            Column(Modifier.verticalScroll(rememberScrollState())){
                ex.filter{g.name(it).contains(q,true)}.sortedBy{g.name(it)}.forEach{a->
                    Line(g.name(a),g.muscles(a.ids())){add(a.str("Name"),a.optBoolean("Timed"),false)}
                }
            }
        }
    },confirmButton={TextButton(onClick={show=false}){Text(g.t("Zamknij","Close"))}})
}
@Composable fun WorkoutFields(g:Gym,x:Obj,revision:Int,change:()->Unit){
    val groups=remember(revision){x.rows("_groups")}
    val total=groups.sumOf{it.rows("_rows").size}
    val done=groups.sumOf{it.rows("_rows").count{r->r.str("Seconds").isNotBlank()||r.str("Reps").isNotBlank()}}
    Hint("$done / $total "+g.t("serii","sets"))
    LinearProgressIndicator(progress={done.toFloat()/total.coerceAtLeast(1)},modifier=Modifier.fillMaxWidth())
    groups.forEach{group->
        val timed=group.optBoolean("_timed")
        val same=group.optBoolean("_same")
        val rows=group.rows("_rows")
        Panel{
            Title(g.name(group))
            val prev=g.person!!.rows("History").filter{it.str("Start")<x.str("Start")}.sortedByDescending{it.str("Start")}
                .map{s->s.rows("Sets").filter{it.str("Name")==group.str("Name")}}.firstOrNull{it.isNotEmpty()}
            if(group.str("_goal").isNotEmpty())Hint(g.t("Cel  ","Target  ")+group.str("_goal"))
            if(prev!=null)Hint(g.t("Ostatnio  ","Previous  ")+prev.joinToString("  /  "){it.result()})
            if(!timed){
                Row(verticalAlignment=Alignment.CenterVertically){
                    Text(g.t("Wspólny ciężar","Same weight"),Modifier.weight(1f))
                    Switch(same,{on->
                        if(on)group.put("Kg",rows.firstOrNull()?.str("Kg")) else rows.forEach{it.put("Kg",group.str("Kg"))}
                        group.put("_same",on);change()
                    })
                }
                if(same)Field("kg",remember(revision){group.str("Kg")},true){group.put("Kg",it);change()}
            }
            rows.forEachIndexed{i,r->
                Row(horizontalArrangement=Arrangement.spacedBy(10.dp),verticalAlignment=Alignment.CenterVertically){
                    Text((i+1).toString().padStart(2,'0'),color=colors.primary,fontWeight=FontWeight.Bold)
                    val k=if(timed)"Seconds" else "Reps"
                    Field(if(timed)g.t("Sekundy","Seconds") else g.t("Powt.","Reps"),remember(revision){r.str(k)},true,Modifier.weight(1f)){r.put(k,it);change()}
                    if(!timed&&!same)Field("kg",remember(revision){r.str("Kg")},true,Modifier.weight(1f)){r.put("Kg",it);change()}
                }
            }
        }
    }
}

@Composable fun RestTimer(g:Gym,e:Editor){
    var now by remember { mutableLongStateOf(android.os.SystemClock.elapsedRealtime()) }
    LaunchedEffect(e.until){
        while(e.until>0){
            now=android.os.SystemClock.elapsedRealtime()
            if(now>=e.until){
                e.until=0
                g.message(g.t("Koniec przerwy","Rest complete"))
                break
            }
            delay(300)
        }
    }
    Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(4.dp)){
        Hint(g.t("Przerwa","Rest"))
        Spacer(Modifier.weight(1f))
        if(e.until>0){
            val s=((e.until-now+999)/1000).coerceAtLeast(0)
            Title("%d:%02d".format(s/60,s%60))
            TextButton(onClick={e.until=0}){Text("Stop")}
        }else listOf(60,90,120).forEach{n->
            OutlinedButton(onClick={now=android.os.SystemClock.elapsedRealtime();e.until=now+n*1000L},contentPadding=PaddingValues(horizontal=10.dp)){Text("$n s")}
        }
    }
}
