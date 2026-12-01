// Shared heading for every discovery rail. Content varies; geometry does not.
export default function RailHeading({ title, description, id, headingLevel = 2, children }) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return <header className="wf-rail-heading">
    <div className="wf-rail-heading-copy">
      <Heading id={id}>{title}</Heading>
      {description ? <p className="wf-rail-deck">{description}</p> : null}
    </div>
    {children ? <div className="wf-rail-heading-controls">{children}</div> : null}
  </header>;
}
