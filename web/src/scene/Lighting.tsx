export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.22} color="#8fd0ea" />
      <hemisphereLight args={['#2f9bc4', '#01060d', 0.34]} />
      <directionalLight position={[180, 240, -120]} intensity={1.8} color="#cfe9ff" />
      <directionalLight position={[-160, 70, 150]} intensity={0.55} color="#7dd3fc" />
    </>
  )
}
