export default function FormField({
  label,
  name,
  error,
  children,
  ...props
}) {
  return (
    <div className="form-field">
      <label htmlFor={name}>{label}</label>
      {children || <input id={name} name={name} {...props} />}
      {error ? <span className="error">{error}</span> : null}
    </div>
  );
}
