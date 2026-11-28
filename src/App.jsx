import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { Heart, MessageCircle, Compass, LogOut, Search, Send, ShieldCheck, Users, Sparkles, ArrowLeft, X, Flag } from 'lucide-react'

const blocked = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /(?:https?:\/\/|www\.)\S+/i,
  /(?:\+?\d[\d\s().-]{7,}\d)/,
  /@[a-z0-9_.]{2,}/i,
  /\b(?:instagram|insta|whatsapp|telegram|snapchat|facebook|youtube)\b/i,
  /\b(?:upi|paytm|gpay|phonepe|aadhaar|aadhar|pan card|ifsc)\b/i
]
function containsPersonal(text) { return blocked.some((pattern) => pattern.test(text)) }
function initials(name='HUMSFR') { return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('') }
function Avatar({name}) { return <div className="avatar">{initials(name)}</div> }

export default function App() {
  const [session,setSession]=useState(null)
  const [profile,setProfile]=useState(null)
  const [mode,setMode]=useState('login')
  const [name,setName]=useState('')
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [authBusy,setAuthBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [tab,setTab]=useState('discover')
  const [people,setPeople]=useState([])
  const [search,setSearch]=useState('')
  const [active,setActive]=useState(null)
  const [messages,setMessages]=useState([])
  const [draft,setDraft]=useState('')
  const [busy,setBusy]=useState(false)
  const [reporting,setReporting]=useState(null)

  useEffect(()=>{
    if(!supabase) return
    supabase.auth.getSession().then(({data})=>setSession(data.session))
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next))
    return ()=>subscription.unsubscribe()
  },[])
  useEffect(()=>{
    if(!session) { setProfile(null); return }
    let alive=true
    ;(async()=>{
      const {data,error}=await supabase.from('profiles').select('*').eq('id',session.user.id).maybeSingle()
      if(error) { setNotice(error.message); return }
      if(!data) {
        const display=(session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Member').slice(0,40)
        const result=await supabase.from('profiles').insert({id:session.user.id,display_name:display}).select().single()
        if(result.error) { setNotice(result.error.message); return }
        if(alive) setProfile(result.data)
      } else if(alive) setProfile(data)
    })()
    return ()=>{alive=false}
  },[session])
  useEffect(()=>{
    if(!session || !profile) return
    loadPeople()
  },[session,profile])
  async function loadPeople() {
    const {data,error}=await supabase.from('profiles').select('id,display_name').neq('id',session.user.id).order('created_at',{ascending:false}).limit(100)
    if(error) setNotice(error.message); else setPeople(data||[])
  }
  async function authenticate(e) {
    e.preventDefault(); setAuthBusy(true); setNotice('')
    try {
      if(mode==='signup') {
        if(name.trim().length<2) throw new Error('Please enter a display name (at least 2 characters).')
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{display_name:name.trim().slice(0,40)}}})
        if(error) throw error
        if(!data.session) setNotice('Account created. Check your email to confirm, then sign in.')
        else setNotice('Welcome to HUMSFR!')
      } else {
        const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password})
        if(error) throw error
      }
    } catch(err) { setNotice(err.message || 'Something went wrong.') }
    finally { setAuthBusy(false) }
  }
  async function startChat(person) {
    setBusy(true); setNotice('')
    try {
      const {data:existing}=await supabase.from('conversation_members').select('conversation_id').eq('user_id',session.user.id)
      let found=null
      for(const row of existing||[]) {
        const {data:members}=await supabase.from('conversation_members').select('user_id').eq('conversation_id',row.conversation_id)
        if(members?.length===2 && members.some(m=>m.user_id===person.id)) { found=row.conversation_id; break }
      }
      if(!found) {
        const {data:conv,error}=await supabase.from('conversations').insert({kind:'direct',created_by:session.user.id}).select().single()
        if(error) throw error
        const {error:memberError}=await supabase.from('conversation_members').insert([
          {conversation_id:conv.id,user_id:session.user.id,member_role:'owner'},
          {conversation_id:conv.id,user_id:person.id,member_role:'member'}
        ])
        if(memberError) throw memberError
        found=conv.id
      }
      setActive({...person,conversation_id:found}); setTab('messages')
    } catch(err) { setNotice(err.message || 'Could not start chat.') }
    finally { setBusy(false) }
  }
  useEffect(()=>{
    if(!active || !session) return
    let channel
    let alive=true
    async function load() {
      const {data,error}=await supabase.from('messages').select('id,sender_id,body,created_at').eq('conversation_id',active.conversation_id).order('created_at',{ascending:true}).limit(100)
      if(error) setNotice(error.message); else if(alive) setMessages(data||[])
      channel=supabase.channel('chat-'+active.conversation_id)
        .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+active.conversation_id},payload=>{
          setMessages(old=>old.some(m=>m.id===payload.new.id)?old:[...old,payload.new])
        }).subscribe()
    }
    load()
    return ()=>{alive=false; if(channel) supabase.removeChannel(channel)}
  },[active,session])
  async function sendMessage(e) {
    e.preventDefault()
    const body=draft.trim()
    if(!body || !active) return
    if(containsPersonal(body)) { setNotice('HUMSFR does not allow contact details, links, social IDs, payment details or personal information.'); return }
    setDraft('')
    const {error}=await supabase.from('messages').insert({conversation_id:active.conversation_id,sender_id:session.user.id,body})
    if(error) { setDraft(body); setNotice(error.message) } else setNotice('')
  }
  async function submitReport() {
    if(!reporting) return
    const {error}=await supabase.from('reports').insert({reporter_id:session.user.id,target_user_id:reporting.id,reason:'Policy violation',details:'Reported from profile/chat.'})
    setNotice(error?'Could not submit report.':'Report submitted for review.')
    setReporting(null)
  }
  const visiblePeople=useMemo(()=>people.filter(p=>p.display_name?.toLowerCase().includes(search.toLowerCase())),[people,search])
  if(!supabase) return <main className="setup"><div className="brand-mark">H</div><h1>HUMSFR</h1><p>App configuration is not finished yet.</p><p>Add the Supabase environment variables in Vercel to connect this app.</p></main>
  if(!session) return <main className="auth-wrap"><section className="auth-card"><div className="brand-mark">H</div><div className="eyebrow">YOUR PEOPLE. YOUR SPACE.</div><h1>Find your <span>people.</span></h1><p className="muted">A calmer place to meet and connect.</p>
    <div className="switch"><button className={mode==='login'?'selected':''} onClick={()=>setMode('login')}>Sign in</button><button className={mode==='signup'?'selected':''} onClick={()=>setMode('signup')}>Create account</button></div>
    <form onSubmit={authenticate} className="auth-form">{mode==='signup'&&<label>Display name<input value={name} onChange={e=>setName(e.target.value)} placeholder="What should people call you?" maxLength={40} required /></label>}<label>Email for private login<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" /></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required autoComplete={mode==='signup'?'new-password':'current-password'} /></label><button className="primary" disabled={authBusy}>{authBusy?'Please wait…':mode==='signup'?'Create my account':'Sign in'} <span>→</span></button></form>
    <div className="policy"><ShieldCheck size={16}/> No photos, videos, contact details, social IDs or payment details in public profiles or chats.</div>{notice&&<p className="notice">{notice}</p>}<p className="fine">Your login email is used privately for account access. It is not shown on your profile.</p>
  </section></main>
  return <div className="app-shell"><header className="topbar"><div className="brand"><div className="brand-mark small">H</div><div><b>HUMSFR</b><small>Find your people</small></div></div><div className="user-chip"><Avatar name={profile?.display_name}/><span>{profile?.display_name||'Member'}</span><button className="icon-btn" title="Sign out" onClick={()=>supabase.auth.signOut()}><LogOut size={17}/></button></div></header>
    <main className="main"><section className="welcome"><div><div className="eyebrow">WELCOME TO YOUR SPACE</div><h1>Good connections<br/><span>start here.</span></h1><p>Discover people and build meaningful conversations.</p></div><div className="welcome-art"><div className="orb orb1"/><div className="orb orb2"/><Sparkles size={34}/></div></section>
    {notice&&<div className="notice-bar"><span>{notice}</span><button onClick={()=>setNotice('')}><X size={16}/></button></div>}
    {tab==='discover'&&<section className="content"><div className="section-head"><div><h2>Discover people</h2><p>Say hello to someone new.</p></div><span className="count">{visiblePeople.length} members</span></div><div className="searchbox"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by display name"/></div><div className="people-grid">{visiblePeople.map(person=><article className="person-card" key={person.id}><Avatar name={person.display_name}/><h3>{person.display_name}</h3><p>HUMSFR member</p><button className="outline" disabled={busy} onClick={()=>startChat(person)}><MessageCircle size={16}/> Message</button><button className="report-link" onClick={()=>setReporting(person)}><Flag size={13}/> Report</button></article>)}</div>{visiblePeople.length===0&&<div className="empty"><Users size={28}/><b>No members to show yet</b><p>Invite a friend to join HUMSFR and start connecting.</p></div>}</section>}
    {tab==='messages'&&<section className="content"><div className="section-head"><div><h2>Messages</h2><p>Text-only conversations.</p></div></div>{!active?<div className="empty"><MessageCircle size={28}/><b>Your conversations will appear here</b><p>Discover a member and tap Message to start a chat.</p><button className="outline" onClick={()=>setTab('discover')}>Explore members</button></div>:<div className="chat-card"><div className="chat-head"><button className="icon-btn" onClick={()=>setActive(null)}><ArrowLeft/></button><Avatar name={active.display_name}/><b>{active.display_name}</b><button className="report-link push" onClick={()=>setReporting(active)}><Flag size={14}/> Report</button></div><div className="chat-messages">{messages.map(m=><div key={m.id} className={'bubble '+(m.sender_id===session.user.id?'mine':'theirs')}><p>{m.body}</p><small>{new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></div>)}</div><form className="composer" onSubmit={sendMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={2000}/><button className="send-btn" disabled={!draft.trim()}><Send size={18}/></button></form><p className="chat-note"><ShieldCheck size={13}/> Contact details and links are not allowed.</p></div>}</section>}
    {tab==='profile'&&<section className="content"><div className="section-head"><div><h2>Your profile</h2><p>Only your display name is public.</p></div></div><div className="profile-card"><Avatar name={profile?.display_name}/><h2>{profile?.display_name}</h2><p>HUMSFR member</p><div className="policy"><ShieldCheck size={16}/> Your email stays private and is used only for login.</div></div></section>}
    </main><nav className="bottom-nav"><button className={tab==='discover'?'active':''} onClick={()=>{setTab('discover');setActive(null)}}><Compass/><span>Discover</span></button><button className={tab==='messages'?'active':''} onClick={()=>setTab('messages')}><MessageCircle/><span>Messages</span></button><button className={tab==='profile'?'active':''} onClick={()=>setTab('profile')}><Heart/><span>Profile</span></button></nav>
    {reporting&&<div className="modal-backdrop"><div className="modal"><button className="icon-btn close" onClick={()=>setReporting(null)}><X/></button><Flag size={24}/><h3>Report {reporting.display_name}?</h3><p>Our moderation team can review this account for policy violations.</p><button className="primary" onClick={submitReport}>Submit report</button><button className="cancel" onClick={()=>setReporting(null)}>Cancel</button></div></div>}
  </div>
}