
function Card({
  children,
  dark = false,
  hover = false,
  className = '',
  ...props
}) {
  return (
    <div
      {...props}
      className={`
        ${dark ? 'dark-card' : 'surface-card'}
        ${hover ? 'transition-shadow duration-300 hover:shadow-lg' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  )
}

export default Card
