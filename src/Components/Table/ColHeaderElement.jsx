// `...rest` reaches the DOM: a `title` or an `aria-label` given here used to be dropped silently, which is how the
// league's J/V/D/E headers lost their explanation.
export default function ColHeaderElement({children, className, ...rest}) {
    return <div role={'columnheader'} className={className} {...rest}>{children}</div>;
}
