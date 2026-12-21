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

@Composable fun DateButton(g:Gym,date:LocalDate,pick:(LocalDate)->Unit){
    val ctx=LocalContext.current
    TextButton(onClick={android.app.DatePickerDialog(ctx,{_,y,m,d->pick(LocalDate.of(y,m+1,d))},date.year,date.monthValue-1,date.dayOfMonth).show()}){
        Icon(Icons.Default.DateRange,null,Modifier.size(18.dp))
        Text("  "+g.fmt(date))
    }
}
@Composable fun WeekPicker(g:Gym,p:Obj){
    val date=g.date
    Panel{
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically){
            IconButton(onClick={g.date=date.minusWeeks(1)}){Icon(Icons.Default.KeyboardArrowLeft,g.t("Poprzedni tydzień","Previous week"))}
            DateButton(g,date){g.date=it}
            IconButton(onClick={g.date=date.plusWeeks(1)}){Icon(Icons.Default.KeyboardArrowRight,g.t("Następny tydzień","Next week"))}
        }
        Row(horizontalArrangement=Arrangement.spacedBy(3.dp)){
            repeat(7){i->
                val d=date.monday().plusDays(i.toLong())
                val active=d==date
                val done=p.sessions(d).isNotEmpty()
                Surface(onClick={g.date=d},shape=RoundedCornerShape(14.dp),modifier=Modifier.weight(1f),
                    color=if(active)colors.primary else Color.Transparent){
                    Column(Modifier.padding(vertical=9.dp),horizontalAlignment=Alignment.CenterHorizontally){
                        Text(g.fmt(d,"EE").take(2).uppercase(),fontSize=10.sp)
                        Text(d.dayOfMonth.toString(),fontWeight=FontWeight.Bold)
                        Spacer(Modifier.size(6.dp).background(when{done->if(active)colors.onPrimary else colors.primary;p.plan(d)!=null->if(active)colors.onPrimary else colors.outline;else->Color.Transparent},CircleShape))
                    }
                }
            }
        }
    }
}
fun Gym.train(day:Obj){
    editor=Editor("History",obj("Name" to day.str("Name"),"Start" to date.atTime(LocalTime.now().withNano(0)).toString(),
        "Rating" to 5,"Targets" to day.getJSONArray("Items"),"Sets" to JSONArray()))
}
@Composable fun Dashboard(g:Gym,p:Obj){
    val d=g.date
    val plan=p.plan(d)
    val today=p.sessions(d)
    val week=(0L..6L).flatMap{p.sessions(d.monday().plusDays(it))}
    val sets=week.flatMap{it.rows("Sets")}
    WeekPicker(g,p)
    val next=(1L..60L).map{d.plusDays(it)}.firstOrNull{p.plan(it)!=null}
    val plans=p.rows("Plans").filter{it.str("StartsOn")<=d.toString()}
    var menu by remember{mutableStateOf(false)}
    Box(Modifier.fillMaxWidth().clip(soft).background(Brush.linearGradient(listOf(Color(0xFF233F41),Color(0xFF142533))))){
        Canvas(Modifier.matchParentSize()){
            val r=size.width*.34f
            repeat(7){
                drawCircle(aqua.copy(alpha=.12f),r-it*10.dp.toPx().coerceAtMost(r/8),androidx.compose.ui.geometry.Offset(size.width*.95f,0f),style=Stroke(2.dp.toPx()))
            }
        }
        Column(Modifier.padding(21.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
            Text(g.fmt(d,"EEEE, d MMM").uppercase(),color=lime,fontSize=12.sp,letterSpacing=1.sp,fontWeight=FontWeight.Bold)
            Text(plan?.str("Name") ?: if(today.isNotEmpty())g.t("Trening zapisany","Workout saved") else if(plans.isEmpty())g.t("Twój pierwszy plan","Your first plan") else g.t("Dzień wolny","Rest day"),
                fontSize=28.sp,lineHeight=32.sp,fontWeight=FontWeight.Bold,color=Color.White)
            val items=plan?.rows("Items").orEmpty()
            val detail=if(plan!=null) "${items.size} "+g.t("ćw.","ex.")+"   /   "+items.sumOf{it.optInt("Count")}+" "+g.t("serii","sets")+"\n"+g.targets(items)
                else if(next!=null)g.t("Kolejny trening: ","Next workout: ")+g.fmt(next)+" · "+p.plan(next)?.str("Name")
                else g.t("Wybierz ćwiczenia i przypisz plan do dni tygodnia.","Choose exercises and assign the plan to weekdays.")
            Text(detail.trim(),color=Color(0xFFD4E5EA),fontSize=14.sp)
            Button(onClick={when{plan!=null->g.train(plan);plans.isEmpty()->g.tab=1;else->menu=true}},
                colors=ButtonDefaults.buttonColors(containerColor=lime,contentColor=ink),modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){
                Icon(Icons.Default.PlayArrow,null)
                Text(when{plan!=null->if(today.isEmpty())g.t("Rozpocznij trening","Start workout") else g.t("Dodaj kolejny trening","Log another workout")
                    plans.isEmpty()->g.t("Przejdź do planów","View plans");else->g.t("Wybierz plan","Choose plan")},fontWeight=FontWeight.Bold)
            }
        }
    }
    if(g.tab==2)OutlinedButton(onClick={
        g.editor=Editor("Free",obj("Name" to g.t("Trening własny","Custom workout"),"Items" to JSONArray()))
    },modifier=Modifier.fillMaxWidth()){Text(g.t("+ Trening bez planu","+ Unplanned workout"))}
    if(menu)AlertDialog(onDismissRequest={menu=false},title={Title(g.t("Wybierz trening","Choose workout"))},text={
        Column(Modifier.verticalScroll(rememberScrollState())){plans.forEach{val day=it.day(d);Line(day.str("Name")){menu=false;g.train(day)}}}
    },confirmButton={})
    if(plan!=null)Panel{plan.rows("Items").forEachIndexed{i,x->
        Row(verticalAlignment=Alignment.CenterVertically){
            Text((i+1).toString().padStart(2,'0'),color=colors.primary,fontWeight=FontWeight.Bold)
            Text(g.name(x),Modifier.weight(1f).padding(horizontal=12.dp))
            Hint(x.goal())
        }
    }}
    if(g.tab==0){
        Title(g.t("Ten tydzień","This week"))
        Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){
            listOf(week.size to g.t("Treningi","Workouts"),sets.size to g.t("Serie","Sets"),week.sumOf{it.optInt("Minutes")} to "Min").forEach{(n,s)->
                Box(Modifier.weight(1f)){Panel{Title(n.toString());Hint(s)}}
            }
        }
        val stats=p.frequency(d)
        if(stats.isNotEmpty())Panel{
            Title(g.t("Partie mięśniowe","Muscle groups"))
            stats.entries.sortedByDescending{it.value}.forEach{(id,n)->
                Row{Text(g.muscles(listOf(id)).ifEmpty{id},Modifier.weight(1f));Text("$n ×",color=colors.primary)}
                LinearProgressIndicator(progress={n.toFloat()/week.size.coerceAtLeast(1)},modifier=Modifier.fillMaxWidth())
            }
            Hint(g.t("Każda partia liczy się raz na trening.","Each muscle group counts once per session."))
        }
    }
    Title(if(g.tab==0)g.t("Wybrany dzień","Selected day") else g.t("Historia treningów","Workout history"))
    var limit by remember(g.tab){mutableIntStateOf(15)}
    val history=p.rows("History").withIndex().filter{g.tab==2 || it.value in today}.let{list->
        list.filter{it.value in today}+list.filter{it.value !in today}.sortedByDescending{it.value.str("Start")}
    }
    if(history.isEmpty())Hint(g.t("Brak zapisanych treningów.","No workouts recorded."))
    history.take(limit).forEach{(i,s)->Panel{
        Line(s.str("Name"),g.fmt(LocalDate.parse(s.str("Start").take(10)))+"  ·  "+s.str("Minutes")+" min  ·  "+s.str("Rating")+"/10",Icons.Default.Edit){
            g.editor=Editor("History",s.copyJson(),i)
        }
        s.rows("Sets").groupBy{g.name(it)}.forEach{(n,rows)->Hint(n+"   "+rows.joinToString("  /  "){it.result()})}
        if(s.str("Notes").isNotBlank())Text(s.str("Notes"))
    }}
    if(history.size>limit)TextButton(onClick={limit+=15}){Text(g.t("Pokaż więcej","Show more"))}
}
fun Obj.result()=when{!isNull("Seconds")->str("Seconds")+" s";!isNull("Km")->str("Km")+" km";else->str("Reps")+if(!isNull("Kg"))" × "+str("Kg")+" kg" else ""}
fun Obj.goal()=str("Count")+" × "+if(isNull("Seconds"))str("Max").ifBlank{str("Min")} else str("Seconds")+" s"
fun Gym.targets(items:List<Obj>)=muscles(items.flatMap{x->person?.rows("Exercises")?.find{it.str("Name")==x.str("Name")}?.ids().orEmpty()}.distinct())

