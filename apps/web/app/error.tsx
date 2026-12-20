"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (<main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,textAlign:"center"}}>
    <div><h1 style={{fontSize:36,marginBottom:8}}>A spell fizzled</h1>
    <p style={{opacity:.8,marginBottom:20}}>Something went wrong loading this page. Try again — your creations are safe.</p>
    <button onClick={() => reset()} style={{background:"#7c3aed",color:"#fff",padding:"12px 24px",borderRadius:999,fontWeight:700,border:"none",cursor:"pointer"}}>Try again</button></div></main>);
}
