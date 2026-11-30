export default function TableElement({children, className, ...rest}) {
    return <div role={'table'} className={className ? `Table ${className}` : 'Table'} {...rest}>{children}</div>;
}
