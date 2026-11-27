export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.16} color="#7cc7e8" />
      <hemisphereLight args={['#2f9bc4', '#01060d', 0.28]} />
      <directionalLight position={[180, 240, -120]} intensity={1.5} color="#cfe9ff" />
      <directionalLight position={[-160, 70, 150]} intensity={0.45} color="#7dd3fc" />
    </>
  )
}
