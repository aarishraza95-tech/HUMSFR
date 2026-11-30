import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import { HUMSFR_PAYMENT_QR } from './humsfr-payment-qr.js'
import { firebaseMessagingReady, getHumsfrPushToken } from './firebase'
import { Home, Compass, Users, MessageCircle, Mic2, Gamepad2, Wallet, Gift, Bell, Settings, UserRound, Search, Send, LogOut, ShieldCheck, Flag, ArrowLeft, Sparkles, Coins, Lock, Heart, X, Phone, PhoneOff, Mic, MicOff, Video, VideoOff } from 'lucide-react'

const groups = [
  ['Introverts','🌙','A quiet corner for thoughtful souls'],['Music','🎵','Share the songs that move you'],['Books','📚','Readers, stories and late-night pages'],['Gaming','🎮','Find your next co-op teammate'],['Art','🎨','Create, share and get inspired'],['Study','🧠','Focus together and grow together'],['Friendship','💜','Meet kind people at your own pace'],['Movies','🎬','For film lovers and storytellers'],['Poetry','✍️','Words, feelings and expression'],['Personal growth','🌱','Small steps, meaningful change']
]
const rooms = [['Late Night Lounge','Easy conversations, no pressure','🌙'],['Music Discovery','Share your current favourite','🎵'],['Study Together','Quiet focus room','📚'],['Poetry Circle','Read a line, share a feeling','✍️']]
const activities = [['🧊','Icebreaker questions','Find an easy way to start talking.'],['🤔','Would you rather','Pick a side and explain why.'],['🧠','Quick trivia','A little friendly brain challenge.'],['🔤','Word chain','Keep the word game going.'],['💬','Group prompts','Thoughtful questions for everyone.'],['💜','Friendship bingo','Discover what you have in common.']]
const blocked = [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,/(?:https?:\/\/|www\.)\S+/i,/(?:\+?\d[\d\s().-]{7,}\d)/,/@[a-z0-9_.]{2,}/i,/\b(?:instagram|insta|whatsapp|telegram|snapchat|facebook|youtube|discord|tiktok)\b/i,/\b(?:upi|paytm|gpay|phonepe|aadhaar|aadhar|pan card|ifsc|bank account)\b/i]
const containsPersonal = value => blocked.some(rule => rule.test(value))
const initials = value => (value || 'H').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join('')
const nav = [
  ['home','Home',Home],['discover','Connect',Compass],['rooms','Rooms',Mic2],['games','Games',Gamepad2],
  ['messages','Inbox',MessageCircle],['communities','Communities',Users],['wallet','Wallet & coins',Wallet],['gifts','Gifts',Gift],
  ['notifications','Notifications',Bell],['profile','Profile',UserRound],['settings','Settings',Settings],['admin','Owner panel',ShieldCheck]
]
function Avatar({name,size='',avatarKey='',avatarUrl='',gender=''}) { const faces={'male':'👦🏻','female':'👧🏻','other':'🧑🏻','prefer_not_to_say':'🧑🏻'}; const legacyFaces={'violet-01':'🧑🏻','violet-02':'👩🏻','violet-03':'👨🏽','violet-04':'👩🏾','violet-05':'👨🏻','violet-06':'👩🏼'}; const face=faces[gender]||legacyFaces[avatarKey]||'🧑🏻'; return <div className={'avatar '+size} aria-label={name+' avatar'} role="img">{face}</div> }

export default function App() {
  const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[mode,setMode]=useState('login')
  const [name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[gender,setGender]=useState('')
  const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState('home')
  const [people,setPeople]=useState([]),[search,setSearch]=useState(''),[interest,setInterest]=useState('All')
  const [followRows,setFollowRows]=useState([]),[friendView,setFriendView]=useState('discover'),[friendLoading,setFriendLoading]=useState(false)
  const [joined,setJoined]=useState(['Music','Books','Friendship']),[active,setActive]=useState(null)
  const [messages,setMessages]=useState([]),[draft,setDraft]=useState(''),[inbox,setInbox]=useState([]),[otherReadAt,setOtherReadAt]=useState(null),[otherTyping,setOtherTyping]=useState(false)
  const typingChannelRef=useRef(null),typingTimerRef=useRef(null),typingIdleTimerRef=useRef(null)
  const [reporting,setReporting]=useState(null),[inboxLoading,setInboxLoading]=useState(false)
  const [communities,setCommunities]=useState([]),[myCommunityIds,setMyCommunityIds]=useState([])
  const [roomList,setRoomList]=useState([]),[roomTitle,setRoomTitle]=useState(''),[roomDescription,setRoomDescription]=useState(''),[roomType,setRoomType]=useState('voice')
  const [gameSessions,setGameSessions]=useState([]),[notifications,setNotifications]=useState([])
  const [walletRows,setWalletRows]=useState([]),[walletLoading,setWalletLoading]=useState(false),[walletBalance,setWalletBalance]=useState(0),[rechargeAmount,setRechargeAmount]=useState(49)
  const [adminStats,setAdminStats]=useState(null),[adminLoading,setAdminLoading]=useState(false),[adminError,setAdminError]=useState(''),[ownerPinState,setOwnerPinState]=useState('checking'),[ownerPin,setOwnerPin]=useState(''),[ownerPinBusy,setOwnerPinBusy]=useState(false)
  const isOwner=session?.user?.email?.toLowerCase()==='kassararsh24@gmail.com'
  const [walletStars,setWalletStars]=useState({total_stars:0,lifetime_earning_inr:0}),[withdrawalRows,setWithdrawalRows]=useState([]),[withdrawalAmount,setWithdrawalAmount]=useState(''),[payoutMethod,setPayoutMethod]=useState('upi'),[payoutDetails,setPayoutDetails]=useState(''),[withdrawalBusy,setWithdrawalBusy]=useState(false)
  const [profileDraft,setProfileDraft]=useState({display_name:'',bio:'',language:'Hindi',interests:[],avatar_key:'violet-01'}),[savingProfile,setSavingProfile]=useState(false)
  const [editingProfile,setEditingProfile]=useState(false)
  const [call,setCall]=useState(null),[callMuted,setCallMuted]=useState(false),[cameraOff,setCameraOff]=useState(false),[callError,setCallError]=useState('')
  const callRef=useRef(null),peerConnectionRef=useRef(null),localStreamRef=useRef(null),remoteStreamRef=useRef(null),remoteAudioRef=useRef(null),remoteVideoRef=useRef(null),localVideoRef=useRef(null),pendingIceRef=useRef([]),audioContextRef=useRef(null),ringTimerRef=useRef(null),callChannelRef=useRef(null),callChannelReadyRef=useRef(false)

  useEffect(()=>{ if(!supabase)return; supabase.auth.getSession().then(({data})=>setSession(data.session)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s)); return ()=>subscription.unsubscribe() },[])
  useEffect(()=>{ if(!session){setProfile(null);return} let live=true; (async()=>{const {data,error}=await supabase.from('profiles').select('id,display_name,bio,avatar_key,language,interests,gender,verification_status').eq('id',session.user.id).maybeSingle(); if(error){setNotice(error.message);return} let p=data; if(!p){const display=(session.user.user_metadata?.display_name||session.user.email?.split('@')[0]||'Member').slice(0,40);const r=await supabase.from('profiles').insert({id:session.user.id,display_name:display,gender:session.user.user_metadata?.gender||null}).select('id,display_name,bio,gender,verification_status').single();if(r.error){setNotice(r.error.message);return}p=r.data} if(live)setProfile(p)})();return()=>{live=false}},[session])
  useEffect(()=>{if(!session)return;let live=true;const channel=supabase.channel('humsfr-delivery:'+session.user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},async p=>{if(!live||p.new.sender_id===session.user.id)return;const {data:member}=await supabase.from('conversation_members').select('conversation_id').eq('conversation_id',p.new.conversation_id).eq('user_id',session.user.id).maybeSingle();if(!live||!member)return;await supabase.from('messages').update({delivered_at:new Date().toISOString()}).eq('id',p.new.id).is('delivered_at',null)}).subscribe();return()=>{live=false;supabase.removeChannel(channel)}},[session?.user?.id]);useEffect(()=>{if(session&&profile)loadPeople()},[session,profile])
  useEffect(()=>{if(session&&(tab==='discover'||tab==='home'||tab==='profile'))loadFollowData()},[session?.user?.id,tab])
  useEffect(()=>{if(!session)return;const channel=supabase.channel('humsfr-follows:'+session.user.id).on('postgres_changes',{event:'*',schema:'public',table:'humsfr_follows'},()=>loadFollowData()).subscribe();return()=>{supabase.removeChannel(channel)}},[session?.user?.id])
  useEffect(()=>{if(session&&tab==='messages')loadInbox()},[session,tab])
  useEffect(()=>{if(session&&tab==='communities')loadCommunities()},[session,tab])
  useEffect(()=>{if(session&&tab==='rooms')loadRooms()},[session,tab])
  useEffect(()=>{if(session&&tab==='games')loadGameSessions()},[session,tab])
  useEffect(()=>{if(session&&tab==='notifications')loadNotifications()},[session,tab])
  useEffect(()=>{if(session&&tab==='wallet')loadWallet()},[session?.user?.id,tab])
  useEffect(()=>{if(session&&tab==='admin'&&isOwner){setAdminStats(null);setOwnerPin('');(async()=>{const {data,error}=await supabase.rpc('humsfr_owner_pin_status');if(error){setAdminError(error.message);setOwnerPinState('error');return}setOwnerPinState(data?.pin_configured?'verify':'setup')})()}},[session?.user?.id,tab,isOwner])
  useEffect(()=>{if(!session)return;const channel=supabase.channel('humsfr-notifications:'+session.user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'humsfr_notifications',filter:'user_id=eq.'+session.user.id},payload=>{setNotifications(old=>[payload.new,...old].slice(0,50));if(document.visibilityState==='visible'&&'Notification'in window&&Notification.permission==='granted'){new Notification(payload.new.title,{body:payload.new.body,tag:'humsfr-'+payload.new.id})}}).subscribe();return()=>{supabase.removeChannel(channel)}},[session?.user?.id])
  useEffect(()=>{if(profile)setProfileDraft({display_name:profile.display_name||'',bio:profile.bio||'',language:profile.language||'Hindi',interests:profile.interests||[],avatar_key:profile.avatar_key||'violet-01'})},[profile])
  useEffect(()=>{if(profile?.gender==='male')setRechargeAmount(9);else if(profile&&rechargeAmount===9)setRechargeAmount(49)},[profile?.gender])
  useEffect(()=>{if(!active||!session)return;let alive=true;const conversationId=active.conversation_id;const markRead=async()=>{const now=new Date().toISOString();const {error:memberError}=await supabase.from('conversation_members').update({last_read_at:now}).eq('conversation_id',conversationId).eq('user_id',session.user.id);if(memberError)setNotice('Seen status error: '+memberError.message);const {error:messageError}=await supabase.from('messages').update({delivered_at:now,read_at:now}).eq('conversation_id',conversationId).neq('sender_id',session.user.id).is('read_at',null);if(messageError)setNotice('Message receipt error: '+messageError.message)};const channel=supabase.channel('humsfr:'+conversationId,{config:{private:true}}).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+conversationId},p=>{if(!alive)return;setMessages(old=>{if(old.some(m=>m.id===p.new.id))return old;if(p.new.sender_id===session.user.id){const pending=old.findIndex(m=>m.pending&&m.body===p.new.body);if(pending>=0)return old.map((m,i)=>i===pending?p.new:m)}return [...old,p.new]});if(p.new.sender_id!==session.user.id)markRead()}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:'conversation_id=eq.'+conversationId},p=>{if(alive)setMessages(old=>old.map(m=>m.id===p.new.id?{...m,...p.new}:m))}).on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversation_members',filter:'conversation_id=eq.'+conversationId},p=>{if(alive&&p.new.user_id!==session.user.id){setOtherReadAt(p.new.last_read_at||null);setOtherTyping(Boolean(p.new.is_typing)&&Date.now()-new Date(p.new.typing_updated_at||0).getTime()<5000)}}).subscribe(status=>{if(status==='SUBSCRIBED'){typingChannelRef.current=channel}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){setNotice('Chat connection reconnecting…')}});(async()=>{const {data,error}=await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at').eq('conversation_id',conversationId).order('created_at',{ascending:true}).limit(100);if(!alive)return;if(error)setNotice(error.message);else setMessages(old=>{const pending=old.filter(m=>m.pending);return [...(data||[]),...pending]});const {data:members}=await supabase.from('conversation_members').select('user_id,last_read_at,is_typing,typing_updated_at').eq('conversation_id',conversationId);const peer=(members||[]).find(m=>m.user_id!==session.user.id);if(alive){setOtherReadAt(peer?.last_read_at||null);setOtherTyping(Boolean(peer?.is_typing)&&Date.now()-new Date(peer?.typing_updated_at||0).getTime()<5000)}markRead()})();return()=>{alive=false;if(typingTimerRef.current)clearTimeout(typingTimerRef.current);if(typingIdleTimerRef.current)clearTimeout(typingIdleTimerRef.current);typingTimerRef.current=null;typingIdleTimerRef.current=null;supabase.from('conversation_members').update({is_typing:false}).eq('conversation_id',conversationId).eq('user_id',session.user.id);typingChannelRef.current=null;setOtherTyping(false);supabase.removeChannel(channel)}},[active?.conversation_id,session?.user?.id])
  useEffect(()=>{if(!active||!session)return;let alive=true;const conversationId=active.conversation_id;const refresh=async()=>{const {data:rows,error}=await supabase.from('messages').select('id,sender_id,body,created_at,delivered_at,read_at').eq('conversation_id',conversationId).order('created_at',{ascending:true}).limit(100);if(!alive)return;if(error){setNotice('Chat refresh error: '+error.message);return}setMessages(old=>{const pending=old.filter(m=>m.pending);return [...(rows||[]),...pending]});const unread=(rows||[]).filter(m=>m.sender_id!==session.user.id&&!m.read_at);if(unread.length){const now=new Date().toISOString();const {error:receiptError}=await supabase.from('messages').update({delivered_at:now,read_at:now}).eq('conversation_id',conversationId).neq('sender_id',session.user.id).is('read_at',null);if(receiptError)setNotice('Seen receipt error: '+receiptError.message);else await supabase.from('conversation_members').update({last_read_at:now}).eq('conversation_id',conversationId).eq('user_id',session.user.id)}const {data:members,error:memberError}=await supabase.from('conversation_members').select('user_id,last_read_at,is_typing,typing_updated_at').eq('conversation_id',conversationId);if(!alive)return;if(memberError){setNotice('Typing refresh error: '+memberError.message);return}const peer=(members||[]).find(m=>m.user_id!==session.user.id);setOtherReadAt(peer?.last_read_at||null);setOtherTyping(Boolean(peer?.is_typing)&&Date.now()-new Date(peer?.typing_updated_at||0).getTime()<6000)};refresh();const timer=setInterval(refresh,1500);return()=>{alive=false;clearInterval(timer)}},[active?.conversation_id,session?.user?.id])
  async function loadPeople(){const {data,error}=await supabase.from('profiles').select('id,display_name,bio,avatar_key,gender').neq('id',session.user.id).order('created_at',{ascending:false}).limit(100);if(error)setNotice(error.message);else setPeople(data||[])}
  async function loadFollowData(){
    if(!session)return;setFriendLoading(true);
    const {data,error}=await supabase.from('humsfr_follows').select('follower_id,following_id,created_at').or('follower_id.eq.'+session.user.id+',following_id.eq.'+session.user.id).order('created_at',{ascending:false}).limit(1000);
    if(error)setNotice('Follow list error: '+error.message);else{
      const rows=data||[];setFollowRows(rows);
      const ids=[...new Set(rows.flatMap(r=>[r.follower_id,r.following_id]).filter(id=>id!==session.user.id))];
      if(ids.length){const {data:profiles,error:profileError}=await supabase.from('profiles').select('id,display_name,bio,avatar_key,gender').in('id',ids);if(profileError)setNotice('Could not load follower profiles: '+profileError.message);else setPeople(old=>[...old.filter(p=>!ids.includes(p.id)),...(profiles||[])]);}
    }
    setFriendLoading(false);
  }
  async function toggleFollow(person){
    if(!session||!person?.id||person.id===session.user.id)return;
    const following=followRows.some(r=>r.follower_id===session.user.id&&r.following_id===person.id);
    setBusy(true);
    const result=following?await supabase.from('humsfr_follows').delete().eq('follower_id',session.user.id).eq('following_id',person.id):await supabase.from('humsfr_follows').insert({follower_id:session.user.id,following_id:person.id});
    if(result.error)setNotice(result.error.code==='23505'?'You already follow this member.':result.error.message);
    else{setFollowRows(old=>following?old.filter(r=>!(r.follower_id===session.user.id&&r.following_id===person.id)):[{follower_id:session.user.id,following_id:person.id,created_at:new Date().toISOString()},...old]);setNotice(following?'Unfollowed.':'You are now following '+(person.display_name||'this member')+'.');}
    setBusy(false);
  }
  const isFollowing=person=>followRows.some(r=>r.follower_id===session?.user?.id&&r.following_id===person.id);
  const followsYou=person=>followRows.some(r=>r.follower_id===person.id&&r.following_id===session?.user?.id);
  const canCommunicateWith=()=>true;
  const followerRows=followRows.filter(r=>r.following_id===session?.user?.id&&canCommunicateWith(people.find(p=>p.id===r.follower_id)?.gender));
  const followingRows=followRows.filter(r=>r.follower_id===session?.user?.id&&canCommunicateWith(people.find(p=>p.id===r.following_id)?.gender));
  const followProfile=id=>people.find(p=>p.id===id)||{id,display_name:'HUMSFR member'};
  async function loadCommunities(){const [{data:items,error},{data:mine}] = await Promise.all([supabase.from('humsfr_communities').select('*').order('name'),supabase.from('humsfr_community_members').select('community_id').eq('user_id',session.user.id)]);if(error)setNotice(error.message);else setCommunities(items||[]);setMyCommunityIds((mine||[]).map(x=>x.community_id))}
  async function toggleCommunity(c){const joined=myCommunityIds.includes(c.id);const result=joined?await supabase.from('humsfr_community_members').delete().eq('community_id',c.id).eq('user_id',session.user.id):await supabase.from('humsfr_community_members').insert({community_id:c.id,user_id:session.user.id});if(result.error)setNotice(result.error.message);else{setMyCommunityIds(old=>joined?old.filter(x=>x!==c.id):[...old,c.id]);setNotice(joined?'You left '+c.name+'.':'You joined '+c.name+'.')}}
  async function loadRooms(){const {data,error}=await supabase.from('humsfr_rooms').select('id,host_id,title,description,room_type,category,status,max_speakers,created_at,profiles:host_id(display_name)').neq('status','ended').order('created_at',{ascending:false}).limit(30);if(error){const fallback=await supabase.from('humsfr_rooms').select('*').neq('status','ended').order('created_at',{ascending:false}).limit(30);if(fallback.error)setNotice(fallback.error.message);else setRoomList(fallback.data||[])}else setRoomList(data||[])}
  async function createRoom(e){e.preventDefault();const title=roomTitle.trim(),description=roomDescription.trim();if(title.length<3)return setNotice('Room title must be at least 3 characters.');if(containsPersonal(title+' '+description))return setNotice('Personal/contact details are not allowed in rooms.');const {data,error}=await supabase.from('humsfr_rooms').insert({host_id:session.user.id,title,description,room_type:roomType,status:'scheduled',category:'General'}).select().single();if(error)setNotice(error.message);else{const joined=await supabase.from('humsfr_room_members').insert({room_id:data.id,user_id:session.user.id,member_role:'host'});if(joined.error)setNotice(joined.error.message);else{setRoomTitle('');setRoomDescription('');setRoomList(old=>[data,...old]);setNotice('Room created. Audio will activate after the voice provider is connected.')}}}
  async function joinRoom(room){const {error}=await supabase.from('humsfr_room_members').upsert({room_id:room.id,user_id:session.user.id,member_role:'listener'},{onConflict:'room_id,user_id'});if(error)setNotice(error.message);else setNotice('You joined the room lobby. Live audio is not connected yet.')}
  async function loadGameSessions(){const {data,error}=await supabase.from('humsfr_game_sessions').select('*').neq('status','completed').order('created_at',{ascending:false}).limit(30);if(error)setNotice(error.message);else setGameSessions(data||[])}
  async function loadAdminDashboard(){if(!session||!isOwner)return;setAdminLoading(true);setAdminError('');const {data,error}=await supabase.rpc('humsfr_owner_dashboard_stats');if(error){setAdminError(error.message);setAdminStats(null)}else{setAdminStats(data);setOwnerPinState('unlocked')}setAdminLoading(false)}
  async function submitOwnerPin(e){e.preventDefault();if(!/^[0-9]{4}$/.test(ownerPin))return setAdminError('PIN exactly 4 digits ka hona chahiye.');setOwnerPinBusy(true);setAdminError('');const fn=ownerPinState==='setup'?'humsfr_owner_pin_setup':'humsfr_owner_pin_verify';const {data,error}=await supabase.rpc(fn,{p_pin:ownerPin});if(error)setAdminError(error.message);else if(data===true){setOwnerPin('');await loadAdminDashboard()}else setAdminError('PIN galat hai. 5 galat attempts par 15 minute lock lagega.');setOwnerPinBusy(false)}
  async function loadWallet(){if(!session)return;setWalletLoading(true);const [ledger,balance,stars,withdrawals]=await Promise.all([supabase.from('humsfr_wallet_transactions').select('id,amount,transaction_type,description,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(100),supabase.from('humsfr_wallet_balances').select('balance').eq('user_id',session.user.id).maybeSingle(),supabase.from('humsfr_star_earnings').select('total_stars,lifetime_earning_inr').eq('user_id',session.user.id).maybeSingle(),supabase.from('humsfr_withdrawal_requests').select('id,amount_inr,payout_method,status,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(30)]);if(ledger.error)setNotice('Wallet could not load: '+ledger.error.message);else setWalletRows(ledger.data||[]);if(balance.error)setNotice('Wallet balance could not load: '+balance.error.message);else setWalletBalance(Number(balance.data?.balance||0));if(stars.error)setNotice('Star earnings could not load: '+stars.error.message);else setWalletStars(stars.data||{total_stars:0,lifetime_earning_inr:0});if(withdrawals.error)setNotice('Withdrawal history could not load: '+withdrawals.error.message);else setWithdrawalRows(withdrawals.data||[]);setWalletLoading(false)}
  async function submitWithdrawal(e){e.preventDefault();if(profile?.gender!=='female')return setNotice('Withdrawal is available only for female accounts.');const amount=Number(withdrawalAmount);if(!Number.isFinite(amount)||amount<=0)return setNotice('Enter a valid withdrawal amount.');if(!payoutDetails.trim())return setNotice('Enter your '+(payoutMethod==='upi'?'UPI ID':'bank account details')+'.');setWithdrawalBusy(true);const {error}=await supabase.from('humsfr_withdrawal_requests').insert({user_id:session.user.id,amount_inr:amount,payout_method:payoutMethod,payout_details:payoutDetails.trim()});if(error)setNotice(error.message);else{setNotice('Withdrawal request submitted. HUMSFR team will review it.');setWithdrawalAmount('');setPayoutDetails('');await loadWallet()}setWithdrawalBusy(false)}
  async function createGameSession(gameType){const {data,error}=await supabase.from('humsfr_game_sessions').insert({host_id:session.user.id,game_type:gameType,status:'waiting'}).select().single();if(error)setNotice(error.message);else{const joined=await supabase.from('humsfr_game_players').insert({session_id:data.id,user_id:session.user.id,team:'A'});if(joined.error)setNotice(joined.error.message);else{setGameSessions(old=>[data,...old]);setNotice('Game lobby created. Invite a friend to join.')}}}
  async function joinGame(game){const {error}=await supabase.from('humsfr_game_players').upsert({session_id:game.id,user_id:session.user.id,team:'B'},{onConflict:'session_id,user_id'});if(error)setNotice(error.message);else setNotice('You joined the game lobby. Gameplay is being connected.')}
  async function enablePushNotifications(){
    if(!('Notification' in window)||!('serviceWorker' in navigator)){setNotice('This browser does not support push notifications.');return}
    if(!firebaseMessagingReady){setNotice('Firebase setup is ready, but the VAPID public key is still needed.');return}
    try{const permission=await Notification.requestPermission();if(permission!=='granted'){setNotice('Please allow notifications in your browser settings.');return}const token=await getHumsfrPushToken();if(!token){setNotice('Could not create a push token. Check the Firebase VAPID key.');return}const {error}=await supabase.from('humsfr_push_tokens').upsert({user_id:session.user.id,token,platform:'web',updated_at:new Date().toISOString()},{onConflict:'token'});if(error)throw error;setNotice('Push notifications enabled on this device.')}catch(e){setNotice('Push setup error: '+(e.message||'Please try again.'))}
  }
  async function loadNotifications(){const {data,error}=await supabase.from('humsfr_notifications').select('*').order('created_at',{ascending:false}).limit(50);if(error)setNotice(error.message);else setNotifications(data||[])}
  async function markNotification(n){if(n.read_at)return;const {error}=await supabase.from('humsfr_notifications').update({read_at:new Date().toISOString()}).eq('id',n.id);if(error)setNotice(error.message);else setNotifications(old=>old.map(x=>x.id===n.id?{...x,read_at:new Date().toISOString()}:x))}
  async function saveProfile(e){e.preventDefault();const display_name=profileDraft.display_name.trim(),bio=profileDraft.bio.trim();if(display_name.length<2)return setNotice('Display name must be at least 2 characters.');if(containsPersonal(display_name+' '+bio))return setNotice('Contact details and personal information are not allowed in profiles.');setSavingProfile(true);const {data,error}=await supabase.from('profiles').update({display_name,bio,language:profileDraft.language,interests:profileDraft.interests,avatar_key:profileDraft.avatar_key,updated_at:new Date().toISOString()}).eq('id',session.user.id).select('id,display_name,bio,avatar_key,language,interests').single();if(error)setNotice(error.message);else{setProfile(data);setNotice('Profile updated successfully.')}setSavingProfile(false)}
  async function authenticate(e){e.preventDefault();setBusy(true);setNotice('');try{if(!supabase)throw new Error('App configuration is missing.');if(mode==='signup'){if(name.trim().length<2)throw new Error('Enter a display name with at least 2 characters.');if(!gender)throw new Error('Select your gender to continue.');const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{display_name:name.trim().slice(0,40),gender}}});if(error)throw error;if(!data.session)setNotice('Account created. Check your email to confirm, then sign in.');else setNotice('Welcome to HUMSFR! Your 120 welcome coins have been added to your wallet.')}else{const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error}}catch(e){setNotice(e.message||'Could not continue.')}finally{setBusy(false)}}
  async function submitIdentityVerification(e){
    e.preventDefault();    const form=e.currentTarget;
    const selfie=form.elements.selfie.files?.[0],voice=form.elements.voice.files?.[0];
    if(!selfie||!voice)return setNotice('Please add both a clear selfie and a short voice recording.');
    if(!['image/jpeg','image/png','image/webp'].includes(selfie.type))return setNotice('Selfie must be JPG, PNG or WEBP.');
    if(!voice.type.startsWith('audio/'))return setNotice('Please upload an audio voice recording.');
    if(selfie.size>10*1024*1024||voice.size>10*1024*1024)return setNotice('Each verification file must be 10 MB or smaller.');
    setBusy(true);setNotice('');
    try{
      const bucket=supabase.storage.from('humsfr-private-verification');
      const base=session.user.id+'/'+Date.now();
      const selfiePath=base+'-selfie.'+(selfie.type==='image/png'?'png':selfie.type==='image/webp'?'webp':'jpg');
      const voiceExt=voice.type.includes('webm')?'webm':voice.type.includes('ogg')?'ogg':voice.type.includes('wav')?'wav':voice.type.includes('mpeg')?'mp3':'m4a';
      const voicePath=base+'-voice.'+voiceExt;
      const up1=await bucket.upload(selfiePath,selfie,{contentType:selfie.type,upsert:false});
      if(up1.error)throw up1.error;
      const up2=await bucket.upload(voicePath,voice,{contentType:voice.type,upsert:false});
      if(up2.error)throw up2.error;
      const {error}=await supabase.from('humsfr_verification_submissions').insert({user_id:session.user.id,selfie_path:selfiePath,voice_path:voicePath});
      if(error)throw error;
      const {data,error:profileError}=await supabase.from('profiles').update({verification_status:'submitted'}).eq('id',session.user.id).select('id,display_name,bio,avatar_key,language,interests,gender,verification_status').single();
      if(profileError)throw profileError;
      setProfile(data);setNotice('Verification submitted. HUMSFR admin will review it manually.');
    }catch(err){setNotice(err.message||'Could not submit verification.')}
    finally{setBusy(false)}
  }
  async function startChat(person){if(!canCommunicateWith(person?.gender)){setNotice('');return}setBusy(true);setNotice('');try{const {data:rows,error}=await supabase.from('conversation_members').select('conversation_id').eq('user_id',session.user.id);if(error)throw error;let id=null;for(const row of rows||[]){const {data:members}=await supabase.from('conversation_members').select('user_id').eq('conversation_id',row.conversation_id);if(members?.length===2&&members.some(m=>m.user_id===person.id)){id=row.conversation_id;break}}if(!id){const {data,error:rpcError}=await supabase.rpc('humsfr_create_direct_conversation',{p_other_user_id:person.id});if(rpcError)throw rpcError;id=data}setActive({...person,conversation_id:id});setMessages([]);setTab('messages')}catch(e){setNotice(e.message||'Could not start chat.')}finally{setBusy(false)}}
  async function loadInbox(){setInboxLoading(true);try{const {data:rows,error}=await supabase.from('conversation_members').select('conversation_id').eq('user_id',session.user.id);if(error)throw error;const result=[];for(const row of rows||[]){const {data:members}=await supabase.from('conversation_members').select('user_id').eq('conversation_id',row.conversation_id);const other=members?.find(m=>m.user_id!==session.user.id);if(!other)continue;const {data:p}=await supabase.from('profiles').select('id,display_name,bio,gender,avatar_key').eq('id',other.user_id).maybeSingle();if(p&&canCommunicateWith(p.gender))result.push({...p,conversation_id:row.conversation_id})}setInbox(result)}catch(e){setNotice(e.message||'Could not load inbox.')}finally{setInboxLoading(false)}}
  function handleDraftChange(value){
    setDraft(value);
    if(!active||!session)return;
    const conversationId=active.conversation_id;
    const userId=session.user.id;
    const writeTyping=async isTyping=>{
      const payload=isTyping?{is_typing:true,typing_updated_at:new Date().toISOString()}:{is_typing:false};
      const {error}=await supabase.from('conversation_members').update(payload).eq('conversation_id',conversationId).eq('user_id',userId);
      if(error)setNotice('Typing status error: '+error.message);
    };
    if(typingTimerRef.current)clearTimeout(typingTimerRef.current);
    if(typingIdleTimerRef.current)clearTimeout(typingIdleTimerRef.current);
    typingTimerRef.current=null;
    typingIdleTimerRef.current=null;
    if(!value.trim()){
      writeTyping(false);
      return;
    }
    // Publish immediately on every keystroke; stop after a brief idle pause.
    writeTyping(true);
    typingIdleTimerRef.current=setTimeout(()=>{
      typingIdleTimerRef.current=null;
      writeTyping(false);
    },650);
  }
  async function sendMessage(e){e.preventDefault();const body=draft.trim();if(!body||!active)return;if(!canCommunicateWith(active.gender)){setNotice('');return}if(containsPersonal(body)){setNotice('HUMSFR does not allow contact details, links, social IDs, payment details or personal information.');return}if(typingTimerRef.current)clearTimeout(typingTimerRef.current);if(typingIdleTimerRef.current)clearTimeout(typingIdleTimerRef.current);supabase.from('conversation_members').update({is_typing:false}).eq('conversation_id',active.conversation_id).eq('user_id',session.user.id);const tempId='pending-'+Date.now();setDraft('');setNotice('');setMessages(old=>[...old,{id:tempId,sender_id:session.user.id,body,created_at:new Date().toISOString(),pending:true}]);const {data,error}=await supabase.from('messages').insert({conversation_id:active.conversation_id,sender_id:session.user.id,body}).select('id,sender_id,body,created_at,delivered_at,read_at').single();if(error){setMessages(old=>old.filter(m=>m.id!==tempId));setDraft(body);setNotice(error.message)}else setMessages(old=>old.map(m=>m.id===tempId?data:m))}

  async function sendCallSignal(callInfo,eventType,payload={}){
    const {error}=await supabase.from('humsfr_call_signals').insert({
      call_id:callInfo.callId,conversation_id:callInfo.conversationId,
      sender_id:session.user.id,receiver_id:callInfo.peerId,event_type:eventType,payload
    });
    if(error)throw error;
  }
  function stopCallRingtone(){if(ringTimerRef.current){clearInterval(ringTimerRef.current);ringTimerRef.current=null}if(navigator.vibrate)navigator.vibrate(0)}
  function playCallRingTone(){
    try{
      const AudioCtx=window.AudioContext||window.webkitAudioContext;
      if(!AudioCtx)return;
      if(!audioContextRef.current)audioContextRef.current=new AudioCtx();
      const ctx=audioContextRef.current;
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      const ring=()=>{
        if(callRef.current?.status==='incoming'&&navigator.vibrate)navigator.vibrate([450,250,450]);
        if(ctx.state!=='running')return;
        const now=ctx.currentTime;
        [440,480].forEach(freq=>{const osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=freq;osc.type='sine';gain.gain.setValueAtTime(0.0001,now);gain.gain.exponentialRampToValueAtTime(0.08,now+0.04);gain.gain.setValueAtTime(0.08,now+1.35);gain.gain.exponentialRampToValueAtTime(0.0001,now+1.55);osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+1.6)})
      };
      stopCallRingtone();ring();ringTimerRef.current=setInterval(ring,4000);
    }catch{}
  }
  useEffect(()=>{
    const unlock=()=>{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;if(!audioContextRef.current)audioContextRef.current=new AudioCtx();if(audioContextRef.current.state==='suspended')audioContextRef.current.resume().catch(()=>{})};
    window.addEventListener('pointerdown',unlock);window.addEventListener('touchstart',unlock);window.addEventListener('keydown',unlock);
    return()=>{window.removeEventListener('pointerdown',unlock);window.removeEventListener('touchstart',unlock);window.removeEventListener('keydown',unlock);stopCallRingtone();if(audioContextRef.current){audioContextRef.current.close().catch(()=>{});audioContextRef.current=null}}
  },[])
  useEffect(()=>{if(call&&(call.status==='incoming'||call.status==='calling'))playCallRingTone();else stopCallRingtone();return()=>stopCallRingtone()},[call?.callId,call?.status])
  useEffect(()=>{if(call?.mediaType==='video'){if(localVideoRef.current&&localStreamRef.current){localVideoRef.current.srcObject=localStreamRef.current;localVideoRef.current.play().catch(()=>{});}if(remoteVideoRef.current&&remoteStreamRef.current){remoteVideoRef.current.srcObject=remoteStreamRef.current;remoteVideoRef.current.play().catch(()=>{});}}},[call?.callId,call?.status]);
  function closeCallMedia(){
    stopCallRingtone();
    if(peerConnectionRef.current){peerConnectionRef.current.onicecandidate=null;peerConnectionRef.current.ontrack=null;peerConnectionRef.current.close();peerConnectionRef.current=null}
    if(localStreamRef.current){localStreamRef.current.getTracks().forEach(track=>track.stop());localStreamRef.current=null}
    if(remoteAudioRef.current)remoteAudioRef.current.srcObject=null;if(remoteVideoRef.current)remoteVideoRef.current.srcObject=null;if(localVideoRef.current)localVideoRef.current.srcObject=null;if(remoteStreamRef.current){remoteStreamRef.current.getTracks().forEach(track=>track.stop());remoteStreamRef.current=null;}setCameraOff(false);
    pendingIceRef.current=[];setCallMuted(false);
  }
  async function finishVoiceCall(eventType='end',notifyPeer=true){
    const current=callRef.current;
    if(current&&notifyPeer){try{await sendCallSignal(current,eventType,{})}catch(e){setCallError(e.message||'Call signal could not be sent.')}}
    closeCallMedia();callRef.current=null;setCall(null);
  }
  function createVoicePeer(current){
    const pc=new RTCPeerConnection({iceServers:[
      {urls:'stun:stun.l.google.com:19302'},
      {urls:'stun:stun1.l.google.com:19302'}    ]});
    peerConnectionRef.current=pc;
    pc.onicecandidate=event=>{
      if(event.candidate){
        const latest=callRef.current;
        if(latest?.callId===current.callId){
          sendCallSignal(latest,'ice-candidate',{candidate:event.candidate.toJSON()}).catch(e=>setCallError(e.message||'Network signal failed.'));
        }
      }
    };
    pc.ontrack=event=>{
      // Keep one stable remote stream; mobile browsers may deliver audio/video in separate ontrack events.
      if(!remoteStreamRef.current)remoteStreamRef.current=new MediaStream();
      if(!remoteStreamRef.current.getTracks().some(track=>track.id===event.track.id))remoteStreamRef.current.addTrack(event.track);
      if(event.track.kind==='video'&&remoteVideoRef.current){
        const video=remoteVideoRef.current;
        video.srcObject=remoteStreamRef.current;
        video.autoplay=true;video.playsInline=true;video.muted=true;
        video.play().catch(()=>setCallError('Remote video received. Tap the video to start playback.'));
        event.track.onunmute=()=>video.play().catch(()=>{});
      }
      if(event.track.kind==='audio'&&remoteAudioRef.current){
        const audio=remoteAudioRef.current;
        // Keep remote audio isolated from video tracks so mobile browsers select
        // the voice track reliably instead of binding the same mixed stream twice.
        audio.srcObject=new MediaStream([event.track]);
        audio.autoplay=true;
        audio.playsInline=true;
        audio.muted=false;
        audio.volume=1;
        event.track.enabled=true;
        const playRemoteAudio=()=>{
          audio.muted=false;
          audio.volume=1;
          audio.play().then(()=>setCallError('')).catch(()=>{
            setCallError('Mic audio received. Press Play on the audio player below or tap Enable speaker.');
          });
        };
        event.track.onunmute=playRemoteAudio;
        if(!event.track.muted)playRemoteAudio();
        event.track.onmute=()=>setCallError('The other member microphone is muted or not sending audio.');
      }
    };
    pc.onconnectionstatechange=()=>{
      if(pc.connectionState==='connected'){
        const latest=callRef.current;
        if(latest?.callId===current.callId){const next={...latest,status:'connected'};callRef.current=next;setCall(next);setCallError('')}
      }else if(pc.connectionState==='failed'){
        setCallError('Connection failed. Check your internet or try again on another network.');
      }
    };
    return pc;
  }
  async function startCall(mediaType='audio'){
    if(!active||callRef.current)return;
    if(!canCommunicateWith(active.gender)){setCallError('');return}
    if(!callChannelReadyRef.current){setCallError('Call service is still connecting. Wait a moment and try again.');return}
    if(!navigator.mediaDevices?.getUserMedia){setCallError('Microphone calls need HTTPS and a browser that supports audio calling.');return}
    try{
      setCallError('');
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:mediaType==='video'?{facingMode:'user'}:false});
      localStreamRef.current=stream;
      const current={callId:crypto.randomUUID(),conversationId:active.conversation_id,peerId:active.id,peerName:active.display_name||'HUMSFR member',status:'calling',role:'caller',mediaType};
      callRef.current=current;setCall(current);
      const pc=createVoicePeer(current);
      stream.getTracks().forEach(track=>pc.addTrack(track,stream));
      const offer=await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendCallSignal(current,'offer',{description:pc.localDescription.toJSON(),mediaType});
    }catch(e){closeCallMedia();callRef.current=null;setCall(null);setCallError(e.message||'Could not start the voice call. Allow microphone access and try again.')}
  }
  async function acceptCall(){
    const current=callRef.current;
    if(!current||current.role!=='receiver'||!current.offer)return;
    try{
      setCallError('');
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:current.mediaType==='video'?{facingMode:'user'}:false});
      localStreamRef.current=stream;
      const pc=createVoicePeer(current);
      await pc.setRemoteDescription(new RTCSessionDescription(current.offer));
      stream.getTracks().forEach(track=>pc.addTrack(track,stream));
      const answer=await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const next={...current,status:'connecting'};
      callRef.current=next;setCall(next);
      await sendCallSignal(next,'answer',{description:pc.localDescription.toJSON()});
      const queued=pendingIceRef.current.filter(item=>item.callId===current.callId);pendingIceRef.current=pendingIceRef.current.filter(item=>item.callId!==current.callId);for(const item of queued){try{await pc.addIceCandidate(new RTCIceCandidate(item.candidate))}catch{}}
    }catch(e){setCallError(e.message||'Could not accept the call. Check microphone permission.')}
  }
  async function handleCallSignal(signal){
    if(signal.event_type==='offer'){
      if(callRef.current)return;
      // Ignore expired offers and calls that already ended or were declined.
      if(!signal.created_at||Date.now()-new Date(signal.created_at).getTime()>45000)return;
      const {data:terminal,error:terminalError}=await supabase.from('humsfr_call_signals').select('id').eq('call_id',signal.call_id).in('event_type',['end','decline']).limit(1).maybeSingle();
      if(terminalError){setCallError('Could not verify call status. Please retry.');return}
      if(terminal)return;
      const {data:peer}=await supabase.from('profiles').select('id,display_name,gender').eq('id',signal.sender_id).maybeSingle();
      if(!canCommunicateWith(peer?.gender)){setCallError('');return}
      const incoming={callId:signal.call_id,conversationId:signal.conversation_id,peerId:signal.sender_id,peerName:peer?.display_name||'HUMSFR member',status:'incoming',role:'receiver',offer:signal.payload?.description,mediaType:signal.payload?.mediaType==='video'?'video':'audio'};
      callRef.current=incoming;setCall(incoming);setCallError('');
      return;
    }
    let current=callRef.current;
    if(signal.event_type==='ice-candidate'&&signal.payload?.candidate&&(!current||current.callId!==signal.call_id)){
      pendingIceRef.current.push({callId:signal.call_id,candidate:signal.payload.candidate});return;
    }
    if(!current||current.callId!==signal.call_id)return;
    if(signal.event_type==='answer'&&peerConnectionRef.current){
      await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(signal.payload.description));
      const queued=pendingIceRef.current.filter(item=>item.callId===current.callId);pendingIceRef.current=pendingIceRef.current.filter(item=>item.callId!==current.callId);for(const item of queued){try{await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(item.candidate))}catch{}}
      const next={...current,status:'connecting'};callRef.current=next;setCall(next);
    }else if(signal.event_type==='ice-candidate'&&signal.payload?.candidate){
      if(peerConnectionRef.current?.remoteDescription){
        try{await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(signal.payload.candidate))}catch{}
      }else pendingIceRef.current.push({callId:signal.call_id,candidate:signal.payload.candidate});
    }else if(signal.event_type==='decline'){
      closeCallMedia();callRef.current=null;setCall(null);setCallError('The other member declined the call.');
    }else if(signal.event_type==='end'){
      closeCallMedia();callRef.current=null;setCall(null);setCallError('Call ended.');
    }
  }
  function toggleCallMute(){const next=!callMuted;setCallMuted(next);localStreamRef.current?.getAudioTracks().forEach(track=>{track.enabled=!next});}
  function toggleCamera(){const next=!cameraOff;setCameraOff(next);localStreamRef.current?.getVideoTracks().forEach(track=>{track.enabled=!next});}
  async function checkMissedIncomingCall(){
    if(!session?.user?.id||callRef.current)return;
    const since=new Date(Date.now()-45000).toISOString();
    const {data,error}=await supabase.from('humsfr_call_signals').select('*').eq('receiver_id',session.user.id).eq('event_type','offer').gte('created_at',since).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(error){setCallError(error.message||'Could not check incoming calls.');return}
    if(data&&!callRef.current)await handleCallSignal(data);
  }
  useEffect(()=>{    if(!session?.user?.id)return;
    callChannelReadyRef.current=false;
    const channel=supabase.channel('humsfr-call-inbox:'+session.user.id)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'humsfr_call_signals',filter:'receiver_id=eq.'+session.user.id},payload=>{
        handleCallSignal(payload.new).catch(e=>setCallError(e.message||'Call connection error.'));
      }).subscribe((status,error)=>{
        callChannelReadyRef.current=status==='SUBSCRIBED';
        if(status==='SUBSCRIBED')checkMissedIncomingCall();
        if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED')setCallError(error?.message||'Call service connection failed. Reopen HUMSFR and try again.');
      });
    callChannelRef.current=channel;
    const missedCallPoll=setInterval(checkMissedIncomingCall,3000);
    return()=>{clearInterval(missedCallPoll);callChannelReadyRef.current=false;callChannelRef.current=null;supabase.removeChannel(channel);closeCallMedia();callRef.current=null;setCall(null)};
  },[session?.user?.id]);

  async function submitReport(){if(!reporting)return;const {error}=await supabase.from('reports').insert({reporter_id:session.user.id,target_user_id:reporting.id,reason:'Policy violation',details:'Reported from HUMSFR profile.'});setNotice(error?'Could not submit report.':'Report submitted for review.');setReporting(null)}
  const visiblePeople=useMemo(()=>people.filter(p=>canCommunicateWith(p.gender)&&(p.display_name||'').toLowerCase().includes(search.toLowerCase())&&(interest==='All'||(p.bio||'').toLowerCase().includes(interest.toLowerCase()))),[people,search,interest,profile?.gender])
  if(!supabase)return <main className="setup"><h1>HUMSFR</h1><p>Supabase configuration is missing.</p></main>
  if(!session)return <main className="auth-wrap"><section className="auth-card"><div className="brand-mark">✦</div><div className="eyebrow">YOUR SPACE, YOUR PEOPLE</div><h1>Find your <span>people.</span></h1><p className="muted">A calmer place to meet and connect.</p>{mode==='signup'&&<div className="card" style={{margin:"14px 0",padding:14,border:"1px solid #9b78ff55",background:"#8b5cf615"}}><b style={{fontSize:16}}>🎁 New member welcome gift</b><p style={{margin:"6px 0 0",fontWeight:700,color:"#c4b5fd"}}>Create your account and get 120 FREE HUMSFR coins!</p><small className="small">Credited automatically once per new account. No payment needed.</small></div>}<div className="switch"><button className={mode==='login'?'selected':''} onClick={()=>setMode('login')}>Sign in</button><button className={mode==='signup'?'selected':''} onClick={()=>setMode('signup')}>Create account</button></div><form onSubmit={authenticate} className="auth-form">{mode==='signup'&&<label>Display name<input value={name} onChange={e=>setName(e.target.value)} maxLength={40} required placeholder="What should people call you?"/></label>}{mode==='signup'&&<label>Gender<select value={gender} onChange={e=>setGender(e.target.value)} required><option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select></label>}<label>Private login email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required autoComplete={mode==='signup'?'new-password':'current-password'} placeholder="At least 8 characters"/></label><button className="primary" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create my account':'Sign in'} <span>→</span></button></form>{notice&&<p className="notice">{notice}</p>}<div className="policy"><ShieldCheck size={16}/> No photos, videos, contact details, social IDs or payment details in profiles or chats.</div><p className="fine">Your email is private and used only for account access.</p></section></main>
  if(session&&profile&&profile.gender&&profile.verification_status!=='approved')return <main className="auth-wrap"><section className="auth-card"><div className="brand-mark">✦</div><div className="eyebrow">HUMSFR TRUST & SAFETY</div><h1>Verify your <span>identity.</span></h1><p className="muted">To help keep HUMSFR genuine, every new member must submit a selfie and a short voice recording. Both genders follow the same review process.</p>{profile.verification_status==='submitted'?<><div className="card"><h3>⏳ Verification under review</h3><p>Your selfie and voice recording were submitted privately. Your account will unlock after manual approval.</p></div><button className="cancel" onClick={()=>supabase.auth.signOut()}>Log out</button></>:<form className="auth-form" onSubmit={submitIdentityVerification}><label>Live selfie<input name="selfie" type="file" accept="image/jpeg,image/png,image/webp" capture="user" required/></label><label>Voice recording<input name="voice" type="file" accept="audio/*" capture required/></label><p className="fine">Record a short voice sample in your own voice. Your files are private and visible only to you and authorized HUMSFR reviewers. They are used only for manual verification.</p><label className="policy"><input type="checkbox" required/> I consent to HUMSFR reviewing my selfie and voice for account verification.</label><button className="primary" disabled={busy}>{busy?'Submitting…':'Submit for verification'} <span>→</span></button></form>}{notice&&<p className="notice">{notice}</p>}<button className="cancel" onClick={()=>supabase.auth.signOut()}>Log out</button></section></main>
  return <div className="app-shell"><header className="topbar"><div className="brand"><div className="brand-mark small">✦</div><div><b>HUMSFR</b><small>Find your people</small></div></div><div className="topright"><button className="iconbtn" onClick={()=>setTab('notifications')}><Bell size={18}/></button>{isOwner&&<button className="iconbtn" title="Owner admin panel" onClick={()=>setTab('admin')}><ShieldCheck size={18}/></button>}<button className="user-chip" onClick={()=>setTab('profile')}><Avatar name={profile?.display_name} avatarKey={profile?.avatar_key} gender={profile?.gender}/><span>{profile?.display_name||'Member'}</span></button><button className="iconbtn" title="Sign out" onClick={()=>supabase.auth.signOut()}><LogOut size={17}/></button></div></header>
  <div className="layout"><aside className="side"><div className="sidehint">MAIN MENU</div>{nav.slice(0,4).map(([id,label,Icon])=><button key={id} className={'navitem '+(tab===id?'active':'')} onClick={()=>{setTab(id);setActive(null)}}><Icon size={18}/>{label}</button>)}<div className="sidehint">YOUR HUMSFR</div>{nav.slice(4).filter(([id])=>id!=='admin'||isOwner).map(([id,label,Icon])=><button key={id} className={'navitem '+(tab===id?'active':'')} onClick={()=>{setTab(id);setActive(null)}}><Icon size={18}/>{label}</button>)}</aside>
  <main className="main">{notice&&<div className="notice-bar"><span>{notice}</span><button onClick={()=>setNotice('')}><X size={16}/></button></div>}
  {tab==='home'&&<section className="frnd-home connect-screen">
    <div className="connect-screen-head">
      <div><span className="home-kicker">HUMSFR</span><h1>Find your people ✨</h1><p>Connect • Talk • Make Friends</p></div>
      <button className="coin-pill" onClick={()=>setTab('wallet')}><Coins size={15}/> {walletBalance.toLocaleString('en-IN')} coins</button>
    </div>
    <div className="reference-hero">
      <div className="reference-hero-copy"><span>YOUR NEXT CONVERSATION STARTS HERE</span><h2>Meet new people.<br/>Make meaningful connections.</h2><p>Discover people, start a chat and find your circle.</p><button onClick={()=>{setTab('discover');setFriendView('discover')}}>Explore people <span>→</span></button></div>
      <div className="reference-hero-art" aria-hidden="true"><span>👩🏻</span><span>👨🏽</span><span>💜</span></div>
    </div>
    {profile?.gender==='male'&&<div onClick={()=>setTab('wallet')} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setTab('wallet')}}} style={{margin:'16px 0',padding:'18px 20px',borderRadius:18,border:'1px solid #f5b94288',background:'linear-gradient(115deg,#3a2350,#211b3c 65%,#473018)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,cursor:'pointer',boxShadow:'0 10px 28px #0003'}}>
      <div><span style={{display:'inline-block',fontSize:11,fontWeight:900,letterSpacing:1.2,color:'#ffd36b',marginBottom:7}}>🎉 BOYS · FIRST RECHARGE OFFER</span><div style={{fontSize:25,fontWeight:950,color:'#fff',lineHeight:1.1}}>₹9 = 25 COINS</div><div style={{fontSize:13,fontWeight:700,color:'#f5e7c5',marginTop:6}}>Special one-time offer on your first recharge only</div></div>
      <div style={{flexShrink:0,background:'#ffd36b',color:'#281a35',borderRadius:12,padding:'11px 13px',fontWeight:900,fontSize:13}}>RECHARGE NOW →</div>
    </div>}
    <div className="connect-tabs">
      {['All','New','Music','Gaming','Study'].map((x,i)=><button key={x} className={'connect-tab '+((interest===(i===0?'All':x))?'selected':'')} onClick={()=>setInterest(i===0?'All':x)}>{x}</button>)}
    </div>
    <div className="connect-section-line"><h2>People to meet</h2><span>{visiblePeople.length} MEMBERS</span></div><div className="chips"><button className="chip" onClick={()=>{setTab('discover');setFriendView('followers')}}>Followers · {followerRows.length}</button><button className="chip" onClick={()=>{setTab('discover');setFriendView('following')}}>Following · {followingRows.length}</button></div>
    <div className="connect-people-grid">
      {visiblePeople.slice(0,24).map((p,i)=>{const following=isFollowing(p);const followedBy=followsYou(p);return <div className="connect-person" key={p.id}>
        <span className={'connect-avatar avatar-tone-'+(i%6)}><Avatar name={p.display_name} avatarKey={p.avatar_key} gender={p.gender}/><b className="connect-online-dot"/></span>
        <strong>{p.display_name}</strong><small>{p.bio||'HUMSFR member'}</small>
        {following?<button className="connect-person-action" disabled={busy} onClick={()=>toggleFollow(p)}>Following ✓</button>:<button className="connect-person-action" disabled={busy} onClick={()=>toggleFollow(p)}>{followedBy?'Follow back +':'Follow +'}</button>}
        <button className="link" onClick={()=>startChat(p)} disabled={busy}><MessageCircle size={15}/> Message</button>
      </div>})}
      {visiblePeople.length===0&&<div className="connect-empty"><span className="connect-empty-art">👥</span><strong>Your circle starts here</strong><p>New HUMSFR members will appear here when they join. Invite friends to grow the community.</p></div>}
    </div><div className="connect-promo" onClick={()=>setTab('rooms')} role="button" tabIndex="0"><span>🎙️</span><div><strong>Live voice rooms</strong><small>Drop in and join the conversation</small></div><b>›</b></div>
    <div className="connect-shortcuts">
      <button onClick={()=>setTab('games')}><span>🎭</span><b>Dumsharas</b></button>
      <button onClick={()=>setTab('rooms')}><span>📻</span><b>HUMSFR Radio</b></button>
      <button onClick={()=>setTab('communities')}><span>💬</span><b>Communities</b></button>
    </div>
    <div className="safe-note"><ShieldCheck size={16}/> Keep it friendly. Never share personal or contact details.</div>
  </section>}{tab==='discover'&&<section>
    <div className="welcome"><div><h1>Discover <span className="gradient">your circle.</span></h1><p>Find people and build real friendships.</p></div></div>
    <div className="chips">
      <button className={'chip '+(friendView==='discover'?'active':'')} onClick={()=>setFriendView('discover')}>Discover</button>
      <button className={'chip '+(friendView==='followers'?'active':'')} onClick={()=>setFriendView('followers')}>Followers ({followerRows.length})</button>
      <button className={'chip '+(friendView==='following'?'active':'')} onClick={()=>setFriendView('following')}>Following ({followingRows.length})</button>
    </div>
    {friendView==='discover'&&<>
      <input className="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="⌕ Search members by display name..."/>
      <div className="chips">{['All','Music','Books','Gaming','Art','Poetry','Study','Movies'].map(x=><button key={x} className={'chip '+(interest===x?'active':'')} onClick={()=>setInterest(x)}>{x}</button>)}</div>
      <div className="sectionhead"><h2>People you may like</h2><span className="small">{visiblePeople.length} MEMBERS</span></div>
      <div className="card">
        {visiblePeople.map(p=>{const following=isFollowing(p);const followedBy=followsYou(p);return <div className="listrow" key={p.id}>
          <Avatar name={p.display_name} avatarKey={p.avatar_key} gender={p.gender}/>
          <div className="grow"><b>{p.display_name}</b><p>{p.bio||'HUMSFR member'}</p></div>
          {following?<button className="join joined" disabled={busy} onClick={()=>toggleFollow(p)}>Following ✓</button>:<button className="join" disabled={busy} onClick={()=>toggleFollow(p)}>{followedBy?'Follow back +':'Follow +'}</button>}
          <button className="link" onClick={()=>startChat(p)} title="Message"><MessageCircle size={15}/></button>
          <button className="link" onClick={()=>setReporting(p)} title="Report"><Flag size={14}/></button>
        </div>})}
        {visiblePeople.length===0&&<div className="empty">{people.length?'No matching members.':'No other members have joined yet.'}</div>}
      </div>
      <div className="sectionhead"><h2>Popular communities</h2></div>
      <div className="grid g2">{groups.slice(0,6).map(g=><div className="card community" key={g[0]}><div className="tileicon">{g[1]}</div><div className="meta"><h3>{g[0]}</h3><p>{g[2]}</p></div></div>)}</div>
    </>}
    {['followers','following'].includes(friendView)&&<div className="card">
      {(friendView==='followers'?followerRows:followingRows).map(r=>{const id=friendView==='followers'?r.follower_id:r.following_id;const p=followProfile(id);const following=isFollowing(p);const followedBy=followsYou(p);return <div className="listrow" key={id}><Avatar name={p.display_name} gender={p.gender}/><div className="grow"><b>{p.display_name}</b><p>{friendView==='followers'?'Follows you':'You follow this member'}</p></div>{following?<button className="join joined" disabled={busy} onClick={()=>toggleFollow(p)}>Following ✓</button>:<button className="join" disabled={busy} onClick={()=>toggleFollow(p)}>{followedBy?'Follow back +':'Follow +'}</button>}<button className="link" onClick={()=>startChat(p)}><MessageCircle size={15}/></button></div>})}
      {(friendView==='followers'?followerRows:followingRows).length===0&&<div className="empty">{friendLoading?'Loading…':friendView==='followers'?'No followers yet.':'You are not following anyone yet.'}</div>}
    </div>}
  </section>}{tab==='communities'&&<section><div className="welcome"><div><h1>Your <span className="gradient">communities.</span></h1><p>Join interest groups and find your people.</p></div><span className="pill">{myCommunityIds.length} JOINED</span></div><div className="grid g2">{communities.map(c=><div className="card" key={c.id}><div className="community"><div className="tileicon">{c.emoji}</div><div className="meta"><h3>{c.name}</h3><p>{c.description}</p><small className="small">{c.category}</small></div></div><button className={'join '+(myCommunityIds.includes(c.id)?'joined':'')} onClick={()=>toggleCommunity(c)}>{myCommunityIds.includes(c.id)?'✓ Joined':'Join community +'}</button></div>)}{communities.length===0&&<div className="card empty">Loading communities…</div>}</div></section>}
  {tab==='messages'&&<section><div className="welcome"><div><h1>Your <span className="gradient">inbox.</span></h1><p>Conversations and good vibes.</p></div></div>{active&&canCommunicateWith(active.gender)?<div className="chat-card"><div className="chat-head"><button className="iconbtn" onClick={()=>setActive(null)}><ArrowLeft/></button><Avatar name={active.display_name} gender={active.gender}/><b>{active.display_name}</b><button className="iconbtn" title="Voice call" onClick={()=>startCall('audio')} disabled={Boolean(call)||!canCommunicateWith(active.gender)}><Phone size={17}/></button><button className="iconbtn" title="Video call" onClick={()=>startCall('video')} disabled={Boolean(call)||!canCommunicateWith(active.gender)}><Video size={17}/></button><button className="link push" onClick={()=>setReporting(active)}><Flag size={14}/> Report</button></div><div className="chat-messages">{messages.map((m,i)=><div key={m.id} className={'bubble '+(m.sender_id===session.user.id?'mine':'theirs')}><p>{m.body}</p><small>{new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}{m.sender_id===session.user.id?(m.read_at?<span style={{color:'#38bdf8',fontWeight:800}}> · ✓✓</span>:<span style={{color:'#a1a1aa',fontWeight:800}}> · ✓</span>):''}</small></div>)}{otherTyping&&<div className="bubble theirs typing-message" role="status" aria-label="Typing"><span className="typing-bubble"><i></i><i></i><i></i></span></div>}</div><form className="composer" onSubmit={sendMessage}><input value={draft} onChange={e=>handleDraftChange(e.target.value)} placeholder="Write a message..." maxLength={2000}/><button className="send-btn" disabled={!draft.trim()}><Send size={18}/></button></form><p className="chat-note"><ShieldCheck size={13}/> Chat and voice/video calls are available for testing with any HUMSFR member.</p></div>:<div className="card">{inboxLoading?'Loading conversations...':inbox.filter(p=>canCommunicateWith(p.gender)).map(p=><div className="listrow" key={p.conversation_id}><Avatar name={p.display_name} gender={p.gender}/><div className="grow"><b>{p.display_name}</b><p>Open your conversation</p></div><button className="join" onClick={()=>{setActive(p);setMessages([])}}>Open</button></div>)}{!inboxLoading&&inbox.length===0&&<div className="empty">Your conversations will appear here. Discover a member and tap Message to start.</div>}</div>}</section>}
  {tab==='rooms'&&<section><div className="welcome"><div><h1>Voice <span className="gradient">rooms.</span></h1><p>Discover rooms, radio and community conversations.</p></div><span className="pill">AUDIO SETUP PENDING</span></div><div className="card"><h3>Create a room</h3><form className="auth-form" onSubmit={createRoom}><label>Room name<input value={roomTitle} onChange={e=>setRoomTitle(e.target.value)} maxLength={70} placeholder="Late Night Lounge" required/></label><label>Short description<input value={roomDescription} onChange={e=>setRoomDescription(e.target.value)} maxLength={240} placeholder="What will people talk about?"/></label><label>Room type<select value={roomType} onChange={e=>setRoomType(e.target.value)}><option value="voice">Voice room</option><option value="radio">HUMSFR Radio</option><option value="making">Making room</option><option value="game">Game room</option></select></label><button className="primary">Create room</button></form></div><div className="sectionhead"><h2>Open rooms</h2><span className="small">{roomList.length} ROOMS</span></div><div className="grid g2">{roomList.map(r=><div className="card room" key={r.id}><span className="pill">{r.room_type.toUpperCase()} · {r.status.toUpperCase()}</span><h3>{r.title}</h3><p className="small">{r.description||'Come in and say hello.'}</p><button className="join" onClick={()=>joinRoom(r)}>Join room lobby</button></div>)}{roomList.length===0&&<div className="card empty">No rooms yet. Create the first HUMSFR room.</div>}</div><p className="chat-note"><ShieldCheck size={13}/> Room listings and memberships work. Real-time microphone/audio streaming still needs a voice provider integration.</p></section>}
  {tab==='games'&&<section><div className="welcome"><div><h1>Play & <span className="gradient">connect.</span></h1><p>Create a game lobby and invite another member.</p></div></div><div className="grid g2">{[['🎭','dumsharas','Dumsharas'],['🧠','trivia','Quick trivia'],['🔤','word-chain','Word chain'],['🎲','ludo','Ludo'],['🏏','cricket','Cricket'],['🎯','bottle-shoot','Bottle shoot']].map(g=><div className="card" key={g[1]}><div className="tileicon">{g[0]}</div><h3>{g[2]}</h3><p className="small">Create a waiting room for this game.</p><button className="join" onClick={()=>createGameSession(g[1])}>Create game lobby</button></div>)}</div><div className="sectionhead"><h2>Game lobbies</h2><span className="small">{gameSessions.length} OPEN</span></div><div className="card">{gameSessions.map(g=><div className="listrow" key={g.id}><div className="tileicon">🎮</div><div className="grow"><b>{g.game_type.replaceAll('-',' ')}</b><p>{g.status} · {new Date(g.created_at).toLocaleString()}</p></div><button className="join" onClick={()=>joinGame(g)}>Join</button></div>)}{gameSessions.length===0&&<div className="empty">No open games. Start the first lobby.</div>}</div><p className="chat-note">Game lobby creation and joining are connected. Turn-based gameplay and multiplayer game engines are still pending.</p></section>}
  {tab==='wallet'&&<section><div className="welcome"><div><h1>Your <span className="gradient">wallet.</span></h1><p>Your HUMSFR coins and account activity.</p></div><button className="join" onClick={loadWallet} disabled={walletLoading}>{walletLoading?'Refreshing…':'↻ Refresh'}</button></div><div className="card hero"><div className="small">AVAILABLE COINS</div><div className="balance">🪙 {walletBalance.toLocaleString('en-IN')}</div><p className="muted">Your verified HUMSFR coin balance. Every credit and debit is recorded below.</p></div>{profile?.gender==='female'&&<div className="card withdrawal-card"><div className="sectionhead"><h2>Girls’ earnings & withdrawal</h2><span className="pill">FEMALE ONLY</span></div><div className="withdrawal-stats"><div><small>Total stars</small><b>⭐ {Number(walletStars.total_stars||0).toLocaleString('en-IN')}</b></div><div><small>Lifetime earning</small><b>₹{Number(walletStars.lifetime_earning_inr||0).toFixed(2)}</b></div></div><p className="muted">Earnings appear here after stars are credited for chats and calls. Minimum withdrawal: 5 stars. Cash conversion: 1–9 stars = ₹1 each; at 10 stars and above = ₹0.81 per star.</p><p className="withdrawable-now"><b>Available to withdraw: ₹{Math.max(0,(Number(walletStars.total_stars||0)<5?0:Number(walletStars.lifetime_earning_inr||0))-withdrawalRows.filter(w=>['pending','processing','paid'].includes(w.status)).reduce((sum,w)=>sum+Number(w.amount_inr||0),0)).toFixed(2)}</b></p><form className="withdrawal-form" onSubmit={submitWithdrawal}><label>Withdrawal amount (₹) · Minimum 5 stars</label><input type="number" min={Number(walletStars.total_stars||0)>=10?'4.05':'5.00'} step="0.01" value={withdrawalAmount} onChange={e=>setWithdrawalAmount(e.target.value)} placeholder="Enter amount" required/><label>Payment method</label><select value={payoutMethod} onChange={e=>setPayoutMethod(e.target.value)}><option value="upi">UPI</option><option value="net_banking">Bank / Net banking</option></select><label>{payoutMethod==='upi'?'UPI ID':'Bank account details'}</label><textarea value={payoutDetails} onChange={e=>setPayoutDetails(e.target.value)} placeholder={payoutMethod==='upi'?'Enter your UPI ID':'Account holder name, account number and IFSC code'} rows="3" required/><p className="fine">Your payout details are private and visible only to you and authorized HUMSFR administrators. Requests are manually reviewed; submission does not mean payment has been sent.</p><button className="primary" type="submit" disabled={withdrawalBusy}>{withdrawalBusy?'Submitting…':'Request withdrawal'}</button></form><div className="sectionhead"><h3>Withdrawal history</h3></div>{withdrawalRows.length===0?<p className="empty">No withdrawal requests yet.</p>:withdrawalRows.map(w=><div className="listrow" key={w.id}><div className="grow"><b>₹{Number(w.amount_inr).toFixed(2)} · {w.payout_method==='upi'?'UPI':'Bank / Net banking'}</b><p>{w.status.toUpperCase()} · {new Date(w.created_at).toLocaleString()}</p></div><span className="pill">{w.status}</span></div>)}</div>}<div className="card recharge-card"><div className="recharge-heading"><div><span className="pill">TEST MODE</span><h3>Recharge coins</h3><p className="muted">₹9 first-recharge offer, then regular coin packs. Payments are currently in test mode.</p></div><span className="recharge-coin">🪙</span></div><div className="recharge-packs">{[{amount:9,coins:25,label:'FIRST RECHARGE ONLY',offer:true},{amount:49,coins:135},{amount:99,coins:275},{amount:199,coins:550},{amount:499,coins:1385}].filter(pack=>!pack.offer||profile?.gender==='male').map(pack=><button type="button" key={pack.amount} className={'recharge-pack '+(rechargeAmount===pack.amount?'selected':'')} onClick={()=>setRechargeAmount(pack.amount)}><b>₹{pack.amount}</b><span>{pack.coins.toLocaleString('en-IN')} demo coins</span>{pack.offer&&<em>FIRST RECHARGE ONLY</em>}</button>)}</div><div className="demo-payment"><div className="demo-payment-top"><b>HUMSFR test payment QR</b><span className="demo-tag">TEST ONLY</span></div><div style={{background:'#fff',borderRadius:16,padding:14,display:'grid',placeItems:'center',margin:'14px auto',maxWidth:300}}><img src={HUMSFR_PAYMENT_QR} alt="HUMSFR test UPI QR code" style={{display:'block',width:'100%',height:'auto',imageRendering:'pixelated'}}/><b style={{color:'#101828',marginTop:8}}>Scan with any UPI app</b></div><div className="demo-pay-details"><b>₹{rechargeAmount}</b><span>{rechargeAmount===9&&profile?.gender==='male'?'25 coins · First recharge offer':({49:'135 coins',99:'275 coins',199:'550 coins',499:'1,385 coins'}[rechargeAmount])}</span><span>UPI ID: 7906123580@ptaxis</span><small>Bank UPI holder name will show as Mohammad Aarish. This is a personal test QR, not a HUMSFR merchant QR.</small></div><p className="demo-warning"><Lock size={14}/> Manual test only. Payment is not automatically verified and coins will not be credited automatically. Do not pay until you are ready to test with a small amount.</p></div></div><div className="sectionhead"><h2>Transaction history</h2><span className="small">{walletRows.length} RECORDS</span></div><div className="card">{walletLoading?<div className="empty">Loading wallet…</div>:walletRows.length===0?<div className="empty"><span style={{fontSize:30}}>🪙</span><h3>No transactions yet</h3><p>Your coin activity will appear here when you earn or receive coins.</p></div>:walletRows.map(row=><div className="listrow" key={row.id}><div className="tileicon">{row.amount>0?'＋':'−'}</div><div className="grow"><b>{row.description||row.transaction_type.replaceAll('_',' ')}</b><p>{row.transaction_type.replaceAll('_',' ')} · {new Date(row.created_at).toLocaleString()}</p></div><strong style={{color:row.amount>0?'#34d399':'#f87171'}}>{row.amount>0?'+':''}{Number(row.amount).toLocaleString('en-IN')} 🪙</strong></div>)}</div><div className="card"><Lock/><h3>Secure wallet</h3><p className="muted">Coin records are read-only for members. Only verified server-side transactions can change your balance. Real recharge will be enabled after your own QR and payment verification are configured.</p></div></section>}
  {tab==='gifts'&&<section><div className="welcome"><div><h1>Send <span className="gradient">kindness.</span></h1><p>Virtual gifts for your community.</p></div><span className="pill">COMING SOON</span></div><div className="grid g3">{[['🌹','Rose'],['💜','Heart'],['🧸','Teddy'],['💎','Diamond'],['👑','Crown'],['🚀','Rocket']].map(g=><div className="card gift" key={g[1]}><div>{g[0]}</div><b>{g[1]}</b><p className="small">Gift sending not active</p></div>)}</div></section>}
  {tab==='notifications'&&<section><div className="welcome"><div><h1>What's <span className="gradient">new.</span></h1><p>Your HUMSFR activity.</p></div></div><div className="card"><button className="primary" type="button" onClick={enablePushNotifications}>Enable phone notifications</button><p className="small">Allow notifications so HUMSFR can alert you when new activity arrives.</p></div><div className="card">{notifications.map(n=><button className="listrow" key={n.id} onClick={()=>markNotification(n)} style={{width:'100%',textAlign:'left',background:n.read_at?'transparent':'#ffffff08',border:0,color:'inherit'}}><div className="tileicon">{n.notification_type==='message'?'💬':n.notification_type==='room'?'🎙️':n.notification_type==='community'?'👥':'✦'}</div><div className="grow"><b>{n.title}</b><p>{n.body}</p><small className="small">{new Date(n.created_at).toLocaleString()}</small></div>{!n.read_at&&<span className="pill">NEW</span>}</button>)}{notifications.length===0&&<div className="empty">No notifications yet.</div>}</div></section>}
  {tab==='profile'&&<section className="ig-profile">
    <div className="ig-profile-top"><div><span className="ig-handle">{(profile?.display_name||'member').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')}</span><span className="ig-private-label"><ShieldCheck size={13}/> {profile?.verification_status==='approved'?'Verified member':'HUMSFR member'}</span></div><button className="ig-more" onClick={()=>setNotice('Your account is protected by HUMSFR community safety rules.')} aria-label="Profile options">•••</button></div>
    <div className="ig-profile-summary"><div className="ig-avatar-ring"><Avatar name={profile?.display_name} size="large" avatarKey={profile?.avatar_key} gender={profile?.gender}/></div><div className="ig-stats"><button onClick={()=>{setTab('discover');setFriendView('followers')}}><b>{followerRows.length}</b><span>Followers</span></button><button onClick={()=>{setTab('discover');setFriendView('following')}}><b>{followingRows.length}</b><span>Following</span></button><button onClick={()=>setTab('wallet')} aria-label="Open coins wallet"><b>🪙</b><span>Coins</span></button></div></div>
    <div className="ig-bio"><b>{profile?.display_name||'HUMSFR Member'}</b><p>{profile?.bio||'Making connections, one hello at a time ✨'}</p>{profile?.language&&<span className="ig-language">{profile.language}</span>}</div>
    <div className="ig-profile-actions"><button className="ig-edit-btn" onClick={()=>setEditingProfile(v=>!v)}>{editingProfile?'Close edit':'Edit profile'}</button><button className="ig-edit-btn secondary" onClick={()=>{setTab('discover');setSearch('')}}>Discover people</button></div>
    {editingProfile&&<form className="card auth-form ig-edit-card" onSubmit={async e=>{await saveProfile(e);setEditingProfile(false)}}><h3>Edit profile</h3><label>Name<input value={profileDraft.display_name} onChange={e=>setProfileDraft({...profileDraft,display_name:e.target.value})} maxLength={40} required/></label><label>Bio<textarea value={profileDraft.bio} onChange={e=>setProfileDraft({...profileDraft,bio:e.target.value})} maxLength={240} placeholder="Write a short bio…"/></label><label>Language<select value={profileDraft.language} onChange={e=>setProfileDraft({...profileDraft,language:e.target.value})}>{['Hindi','English','Telugu','Tamil','Kannada','Malayalam','Bengali','Marathi','Punjabi','Gujarati','Odia'].map(x=><option key={x}>{x}</option>)}</select></label><div><b>Interests</b><div className="chips">{['Music','Books','Gaming','Art','Study','Movies','Poetry','Friendship'].map(x=><button type="button" key={x} className={'chip '+(profileDraft.interests.includes(x)?'active':'')} onClick={()=>setProfileDraft({...profileDraft,interests:profileDraft.interests.includes(x)?profileDraft.interests.filter(y=>y!==x):[...profileDraft.interests,x]})}>{x}</button>)}</div></div><button className="primary" disabled={savingProfile}>{savingProfile?'Saving…':'Save changes'}</button></form>}
    <div className="ig-safety"><ShieldCheck size={14}/> Your anime avatar is used only as your profile picture. Profile posts and photo/video sharing are disabled for member safety.</div>
  </section>}
  {tab==='admin'&&isOwner&&<section>
    <div className="welcome"><div><span className="home-kicker">PRIVATE • OWNER ONLY</span><h1>HUMSFR <span className="gradient">Dashboard</span></h1><p>App users, growth and recorded money activity.</p></div>{ownerPinState==='unlocked'&&<button className="primary" onClick={loadAdminDashboard} disabled={adminLoading}>{adminLoading?'Refreshing…':'Refresh'}</button>}</div>
    {adminError&&<div className="notice-bar">{adminError}</div>}
    {ownerPinState==='checking'&&<div className="card">Checking secure owner access…</div>}
    {(ownerPinState==='setup'||ownerPinState==='verify')&&<form className="card auth-form" onSubmit={submitOwnerPin} style={{maxWidth:420,margin:'18px auto'}}>
      <div style={{textAlign:'center',fontSize:34}}>🔐</div><h2>{ownerPinState==='setup'?'Set your 4-digit Secret PIN':'Enter your Secret PIN'}</h2>
      <p className="muted">{ownerPinState==='setup'?'Only you know this PIN. It is stored securely as a one-way hash.':'Owner access unlocks for 15 minutes after successful verification.'}</p>
      <label>4-digit PIN<input inputMode="numeric" type="password" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={ownerPin} onChange={e=>setOwnerPin(e.target.value.replace(/\D/g,'').slice(0,4))} placeholder="••••" required/></label>
      <button className="primary" disabled={ownerPinBusy||ownerPin.length!==4}>{ownerPinBusy?'Please wait…':ownerPinState==='setup'?'Save Secret PIN':'Unlock Owner Panel'}</button>
    </form>}
    {ownerPinState==='unlocked'&&<></>}
    {ownerPinState==='unlocked'&&adminLoading&&!adminStats?<div className="card">Loading owner statistics…</div>:ownerPinState==='unlocked'&&adminStats&&<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:12}}>
      <div className="card"><p className="muted">Total registered users</p><h2>{Number(adminStats.total_users||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Female users</p><h2>{Number(adminStats.female_users||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Male users</p><h2>{Number(adminStats.male_users||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Other / gender unset</p><h2>{Number(adminStats.other_or_unset_gender||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">New users • 7 days</p><h2>{Number(adminStats.new_users_7d||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">New users • 30 days</p><h2>{Number(adminStats.new_users_30d||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Verified app revenue</p><h2>₹{Number(adminStats.verified_revenue_inr||0).toLocaleString('en-IN')}</h2><small className="muted">Only verified payment records</small></div>
      <div className="card"><p className="muted">Paid withdrawals</p><h2>₹{Number(adminStats.withdrawals_paid_inr||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Pending withdrawals</p><h2>₹{Number(adminStats.withdrawals_pending_inr||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Stars earned by members</p><h2>{Number(adminStats.total_stars_earned||0).toLocaleString('en-IN')}</h2></div>
      <div className="card"><p className="muted">Recorded top-up coins</p><h2>{Number(adminStats.recorded_topup_ledger_coins||0).toLocaleString('en-IN')}</h2><small className="muted">{Number(adminStats.recorded_topup_ledger_rows||0)} ledger entries</small></div>
    </div>}
    {ownerPinState==='unlocked'&&<div className="card" style={{marginTop:14}}><h3>Revenue status</h3><p className="muted">{adminStats?.revenue_note||'Revenue will show here after verified payment gateway integration.'}</p><p className="muted">Test/demo coin activity is not counted as real income. Active-now tracking will be added after reliable online-presence tracking is enabled.</p></div>}
  </section>}
  {tab==='settings'&&<section><div className="welcome"><div><h1>Settings & <span className="gradient">safety.</span></h1><p>Your account, your boundaries.</p></div></div><div className="card"><h3>Safety centre</h3><p className="muted">No images, videos, phone numbers, emails, social IDs, government IDs, addresses or payment details are allowed in profiles or messages.</p><button className="link" onClick={()=>supabase.auth.signOut()}>Log out →</button></div></section>}
  </main></div><nav className="bottom-nav">{[['home','Home',Home],['messages','Chats',MessageCircle],['wallet','Wallet',Wallet],['gifts','Gifts',Gift],['profile','Profile',UserRound]].map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);setActive(null)}}><Icon size={20}/><span>{label}</span></button>)}</nav>
  {call&&call.mediaType==='video'&&<div className="ig-video-call">
    <video className="ig-video-remote" ref={remoteVideoRef} autoPlay playsInline/>
    {call.status==='incoming'&&<div className="ig-video-wait"><div className="ig-video-avatar">📹</div><h2>{call.peerName}</h2><p>Incoming video call</p></div>}
    {call.status!=='incoming'&&<video className="ig-video-local" ref={localVideoRef} autoPlay muted playsInline/>}
    <div className="ig-video-top"><div><b>{call.peerName}</b><span>{call.status==='connected'?'Connected':call.status==='calling'?'Calling…':'Connecting…'}</span></div><span className="ig-live-dot"/></div>
    {callError&&<div className="ig-video-error">{callError}</div>}
    <audio key={call.callId} ref={remoteAudioRef} autoPlay playsInline preload="auto" />
    {call.status==='incoming'?<div className="ig-video-controls incoming">
      <button className="ig-call-action decline" onClick={()=>finishVoiceCall('decline',true)}><PhoneOff/><span>Decline</span></button>
      <button className="ig-call-action accept" onClick={acceptCall}><Video/><span>Accept</span></button>
    </div>:<div className="ig-video-controls">
      <button className={'ig-call-action '+(callMuted?'is-off':'')} onClick={toggleCallMute}>{callMuted?<MicOff/>:<Mic/>}<span>{callMuted?'Unmute':'Mute'}</span></button>
      <button className={'ig-call-action '+(cameraOff?'is-off':'')} onClick={()=>{const off=!cameraOff;setCameraOff(off);localStreamRef.current?.getVideoTracks().forEach(t=>t.enabled=!off)}}>{cameraOff?<VideoOff/>:<Video/>}<span>{cameraOff?'Camera on':'Camera off'}</span></button>
      <button className="ig-call-action decline" onClick={()=>finishVoiceCall('end',true)}><PhoneOff/><span>End</span></button>
    </div>}
    <p className="ig-video-hint">Keep HUMSFR open during your video call</p>
  </div>}
  {call&&call.mediaType!=='video'&&<div className="modal-backdrop"><div className="modal" style={{maxWidth:390,textAlign:'center'}}>
    <div style={{fontSize:42,marginBottom:8}}>📞</div>
    <h3>{call.status==='incoming'?'Incoming voice call':call.status==='calling'?'Calling…':call.status==='connected'?'Voice call connected':'Connecting call…'}</h3>
    <p>{call.peerName}</p>
    <audio key={call.callId} ref={remoteAudioRef} autoPlay playsInline controls muted={false} preload="auto" style={{display:'block',width:'100%',maxWidth:280,height:42,margin:'8px auto',borderRadius:10}}/>
    <button type="button" className="join" style={{margin:'8px auto'}} onClick={()=>{const audio=remoteAudioRef.current;if(audio){audio.muted=false;audio.volume=1;audio.play().catch(()=>setCallError('Audio playback was blocked. Tap again to enable speaker.'));}}}>🔊 Enable speaker</button>
    {callError&&<p className="notice">{callError}</p>}
    {call.status==='incoming'?<div style={{display:'flex',gap:12,justifyContent:'center',marginTop:18}}><button className="primary" onClick={acceptCall}><Phone size={16}/> Accept</button><button className="cancel" onClick={()=>finishVoiceCall('decline',true)}><PhoneOff size={16}/> Decline</button></div>:<div style={{display:'flex',gap:12,justifyContent:'center',marginTop:18}}><button className="cancel" onClick={toggleCallMute}>{callMuted?<MicOff size={16}/>:<Mic size={16}/>} {callMuted?'Unmute':'Mute'}</button><button className="primary" onClick={()=>finishVoiceCall('end',true)}><PhoneOff size={16}/> End call</button></div>}
    <p className="fine" style={{marginTop:14}}>Keep this screen open during the call. Microphone access is required.</p>
  </div></div>}
  {reporting&&<div className="modal-backdrop"><div className="modal"><button className="iconbtn close" onClick={()=>setReporting(null)}><X/></button><Flag size={24}/><h3>Report {reporting.display_name}?</h3><p>Our moderation team can review this account for policy violations.</p><button className="primary" onClick={submitReport}>Submit report</button><button className="cancel" onClick={()=>setReporting(null)}>Cancel</button></div></div>}
  </div>
}