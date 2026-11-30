export default function RowElement({children, className, ...rest}) {
    return <div role={'row'} className={className ? `Row ${className}` : 'Row'} {...rest}>{children}</div>;
}
