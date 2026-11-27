export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.45} color="#8fd6ff" />
      <hemisphereLight args={['#38bdf8', '#020617', 0.6]} />
      <directionalLight position={[160, 260, 90]} intensity={2.4} color="#c7ecff" />
      <directionalLight position={[-180, 90, -140]} intensity={1.1} color="#c084fc" />
      <pointLight position={[0, 90, 0]} intensity={35} distance={420} color="#22d3ee" />
    </>
  )
}
