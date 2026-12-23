import Link from "next/link";
export const metadata = { title: "Page not found" };
export default function NotFound() {
  return (<main id="main-content" tabIndex={-1} style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,textAlign:"center"}}>
    <div><h1 style={{fontSize:40,marginBottom:8}}>✨ Lost in the galaxy</h1>
    <p style={{opacity:.8,marginBottom:20}}>That page drifted beyond the stars. Head back home to keep creating.</p>
    <Link href="/" style={{background:"#7c3aed",color:"#fff",padding:"12px 24px",borderRadius:999,fontWeight:700}}>Back to Magic of AI Multiverse</Link></div></main>);
}
