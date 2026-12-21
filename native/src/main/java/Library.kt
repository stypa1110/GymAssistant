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

@Composable fun ProfileScreen(g:Gym,load:()->Unit,export:()->Unit){
    val p=g.person
    if(p==null){
        Panel{
            WelcomeArt()
            Title(g.t("Trenuj po swojemu","Train your way"))
            Hint(g.t("Utwórz profil lub przenieś treningi z pliku gym.json. Dane zostają na telefonie.","Create a profile or bring your workouts over from gym.json. Data stays on this device."))
            if(!g.damaged)Action(g.t("Utwórz profil","Create profile")){g.editor=Editor("People",profile(g.catalog))}
            else Hint(g.t("Błąd odczytu. Przywróć kopię danych.","Read error. Restore a backup."))
        }
    }else Panel{
        g.data.rows("People").forEachIndexed{i,x->
            val age=x.str("BirthDate").takeIf{it.isNotBlank()}?.let{Period.between(LocalDate.parse(it),LocalDate.now()).years}
            val summary=listOfNotNull(age?.let{"$it "+g.t("lat","years")},x.str("Height").takeIf{it.isNotBlank()}?.plus(" cm"),x.latestWeight().takeIf{it.isNotBlank()}?.plus(" kg")).joinToString(" · ")
            Line(x.str("Name"),summary,if(i==g.index)Icons.Default.Edit else Icons.Default.Person){
                if(i==g.index)g.editor=Editor("People",x.copyJson(),i) else g.select(i)
            }
        }
        TextButton(onClick={g.editor=Editor("People",profile(g.catalog))}){Text(g.t("+ Dodaj profil","+ Add profile"))}
    }
    Panel{
        Title(g.t("Dane i kopie","Data and backups"))
        Line(g.t("Importuj gym.json","Import gym.json"),g.t("Z Windows lub poprzedniej aplikacji","From Windows or the previous app"),go=load)
        if(p!=null)Line(g.t("Eksportuj dane","Export data"),go=export)
        if(p!=null || g.damaged)Line(g.t("Przywróć poprzedni zapis","Restore previous save")){g.read(null)}
    }
    if(!g.damaged)Panel{
        Title(g.t("Wygląd","Appearance"))
        Row(horizontalArrangement=Arrangement.spacedBy(6.dp)){
            listOf("dark","light","auto").forEachIndexed{i,k->FilterChip(g.data.str("Theme")==k,{g.save(g.data.copyJson().put("Theme",k))},{Text(listOf(g.t("Ciemny","Dark"),g.t("Jasny","Light"),"Auto")[i])})}
        }
        Line("Polski  /  English",if(g.en)"English" else "Polski"){g.save(g.data.copyJson().put("Language",if(g.en)"pl" else "en"))}
    }
}
@Composable fun Plans(g:Gym,p:Obj){
    var section by rememberSaveable{mutableIntStateOf(0)}
    val kinds=listOf("Plans","Exercises","Muscles")
    Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
        listOf(g.t("Plany","Plans"),g.t("Ćwiczenia","Exercises"),g.t("Partie","Muscles")).forEachIndexed{i,s->
            FilterChip(section==i,{section=i},{Text(s)})
        }
    }
    Action(listOf(g.t("+ Nowy plan","+ New plan"),g.t("+ Nowe ćwiczenie","+ New exercise"),g.t("+ Nowa partia","+ New muscle group"))[section]){
        g.editor=Editor(kinds[section],obj("Id" to uid()))
    }
    if(section==0){
        Panel{
            Title(g.t("Harmonogram","Schedule"))
            Row(verticalAlignment=Alignment.CenterVertically){Hint(g.t("Obowiązuje od","Effective from"));DateButton(g,g.date){g.date=it}}
            val week=p.week(g.date)
            for(i in 0L..6L){
                val day=g.date.monday().plusDays(i)
                var open by remember{mutableStateOf(false)}
                val plans=p.rows("Plans")
                val plan=plans.find{it.str("Id")==week.str(day.key())}
                Box{
                    Line(g.fmt(day,"EEEE").replaceFirstChar{it.uppercase()},plan?.day(g.date)?.str("Name") ?: g.t("Odpoczynek","Rest")){open=true}
                    DropdownMenu(open,{open=false}){
                        (listOf<Obj?>(null)+plans).forEach{choice->
                            DropdownMenuItem(text={Text(choice?.day(g.date)?.str("Name") ?: g.t("Odpoczynek","Rest"))},onClick={
                                open=false
                                g.update{user->
                                    val weeks=user.optJSONObject("Weeks") ?: Obj()
                                    val changed=week.copyJson().put(day.key(),choice?.str("Id"))
                                    user.put("Weeks",weeks.put(g.date.toString(),changed))
                                }
                            })
                        }
                    }
                }
            }
        }
        p.rows("Plans").forEachIndexed{i,x->
            val day=x.day(g.date)
            Panel{
                Line(day.str("Name"),g.targets(day.rows("Items")),Icons.Default.Edit){g.editor=Editor("Plans",x.copyJson(),i)}
                if(x.str("StartsOn").isNotBlank())Hint(g.t("Start: ","Starts ")+x.str("StartsOn"))
                day.rows("Items").forEach{Hint(g.name(it)+"   "+it.goal())}
                val versions=x.optJSONObject("Versions") ?: Obj()
                versions.keys().asSequence().sorted().toList().forEach{k->
                    Line(k,versions.getJSONObject(k).str("Name")){g.editor=Editor("Version",x.copyJson().put("_date",k),i)}
                }
                OutlinedButton(onClick={g.editor=Editor("Version",x.copyJson().put("_date",g.date.toString()),i)}){Text(g.t("Zmień od daty","Change from date"))}
                if(x.str("StartsOn")<=g.date.toString())Action(g.t("Trenuj","Train")){g.train(day)}
            }
        }
    }else{
        var query by rememberSaveable{mutableStateOf("")}
        Field(g.t("Szukaj","Search"),query){query=it}
        val key=kinds[section]
        Panel{
            p.rows(key).withIndex().filter{g.name(it.value).contains(query,true)}.sortedBy{g.name(it.value)}.forEach{(i,x)->
                Line(g.name(x),if(section==2)"" else (if(x.optBoolean("Timed"))"s" else g.t("powt.","reps"))+"  "+g.muscles(x.ids()),Icons.Default.Edit){
                    g.editor=Editor(key,x.copyJson(),i)
                }
            }
        }
    }
}
val measures=listOf("Kg","Waist","Hips","Arm","Thigh","Chest")
fun Gym.metrics()=if(en)listOf("Weight","Waist","Hips","Arm","Thigh","Chest") else listOf("Masa ciała","Talia","Biodra","Ramię","Udo","Klatka")
@Composable fun Progress(g:Gym,p:Obj){
    var metric by rememberSaveable{mutableIntStateOf(0)}
    val rows=p.rows("Measures").withIndex().sortedBy{it.value.str("Date")}
    val unit=if(metric==0)" kg" else " cm"
    Action(g.t("+ Dodaj pomiar","+ Add measurement")){g.editor=Editor("Measures",obj("Date" to LocalDate.now().toString()))}
    Panel{
        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
            g.metrics().forEachIndexed{i,k->FilterChip(metric==i,{metric=i},{Text(k)})}
        }
        val points=rows.mapNotNull{it.value.str(measures[metric]).toFloatOrNull()}
        if(points.isEmpty())Hint(g.t("Brak pomiarów","No measurements")) else{
            Text(points.last().toString()+unit,fontSize=32.sp,fontWeight=FontWeight.Bold)
            Plot(points)
            Hint(g.t("Zmiana od pierwszego pomiaru: ","Change since first measurement: ")+String.format(g.locale,"%+.1f",points.last()-points.first())+unit)
        }
    }
    val sessions=p.rows("History").sortedBy{it.str("Start")}
    val names=sessions.flatMap{it.rows("Sets")}.map{it.str("Name")}.distinct()
    if(names.isNotEmpty())Panel{
        Title(g.t("Rekordy w treningach","Session bests"))
        var selected by remember(names){mutableStateOf(names.first())}
        Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(6.dp)){
            names.forEach{n->FilterChip(selected==n,{selected=n},{Text(g.label(n))})}
        }
        val sets=sessions.map{s->s.rows("Sets").filter{it.str("Name")==selected}}
        val key=when{sets.flatten().any{!it.isNull("Seconds")}->"Seconds";sets.flatten().any{it.optDouble("Kg",0.0)>0}->"Kg";else->"Reps"}
        val best=sets.mapNotNull{it.mapNotNull{x->x.str(key).toFloatOrNull()}.maxOrNull()}
        if(best.isNotEmpty()){Title(best.max().toString()+when(key){"Seconds"->" s";"Kg"->" kg";else->g.t(" powt."," reps")});Plot(best)}
    }
    rows.reversed().forEach{(i,x)->Panel{
        Line(g.fmt(LocalDate.parse(x.str("Date").take(10))),measures.mapIndexedNotNull{j,k->if(x.isNull(k))null else g.metrics()[j]+" "+x.str(k)+if(j==0)" kg" else " cm"}.joinToString(" · "),Icons.Default.Edit){
            g.editor=Editor("Measures",x.copyJson(),i)
        }
    }}
}
@Composable fun Plot(values:List<Float>){
    val c=colors.primary
    Canvas(Modifier.fillMaxWidth().height(104.dp).padding(7.dp)){
        val min=values.min()
        val diff=values.max()-min
        val coords=values.mapIndexed{i,n->androidx.compose.ui.geometry.Offset(if(values.size==1)size.width/2 else size.width*i/values.lastIndex,if(diff==0f)size.height/2 else size.height*(1-(n-min)/diff))}
        repeat(4){val y=size.height*it/3;drawLine(c.copy(alpha=.15f),androidx.compose.ui.geometry.Offset(0f,y),androidx.compose.ui.geometry.Offset(size.width,y))}
        coords.zipWithNext().forEach{(a,b)->drawLine(c,a,b,3.dp.toPx(),StrokeCap.Round)}
        coords.forEach{drawCircle(c,4.dp.toPx(),it)}
    }
}

@Composable private fun WelcomeArt(){
    Canvas(Modifier.fillMaxWidth().height(154.dp).clip(RoundedCornerShape(16.dp))
        .background(Brush.linearGradient(listOf(Color(0xFF1E4243),Color(0xFF122333))))){
        val u=minOf(size.width/275f,size.height/150f)
        val middle=center
        fun pt(x:Float,y:Float)=androidx.compose.ui.geometry.Offset(middle.x+x*u,middle.y+y*u)
        repeat(10){i->
            drawCircle(aqua.copy(alpha=.14f),u*(48+9*i),middle,style=Stroke(u))
        }
        rotate(-24f){
            repeat(6){i->
                drawLine(lime.copy(alpha=.4f),pt(-170f,18f+5*i),pt(-95f+7*i,18f+5*i),2*u)
                drawLine(aqua.copy(alpha=.5f),pt(95f-7*i,-18f-5*i),pt(170f,-18f-5*i),2*u)
            }
            fun block(x:Float,y:Float,w:Float,h:Float,r:Float,a:Color,b:Color){
                drawRoundRect(Brush.verticalGradient(listOf(a,b),middle.y+y*u,middle.y+(y+h)*u),
                    pt(x,y),androidx.compose.ui.geometry.Size(w*u,h*u),androidx.compose.ui.geometry.CornerRadius(r*u))
            }
            block(-87f,-7f,174f,15f,4f,Color.White,Color(0xFF658798))
            repeat(9){i->drawLine(ink.copy(alpha=.35f),pt(-22f+i*5,-6f),pt(-25f+i*5,7f),1.2f*u)}
            for(side in listOf(-1,1)){
                val x=if(side<0)-57f else 34f
                val y=if(side<0)-76f else 60f
                block(x+3,-34f,23f,76f,7f,Color(0xFF587E34),Color(0xFF243F36))
                block(x,-40f,23f,76f,7f,Color(0xFFE1FFA5),Color(0xFF93D548))
                block(x+4,-36f,14f,3f,1f,Color.White,lime)
                block(y,-28f,16f,52f,5f,aqua,Color(0xFF258C82))
            }
        }
    }
}
