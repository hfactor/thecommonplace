# Hiran Venugopalan

Product design leader, Bengaluru. | [hiran.in]({{ site.BaseURL }}) | [hiran.in/work]({{ "work/" | absURL }}) | [hiran.v@gmail.com](mailto:hiran.v@gmail.com)

{{ .Content | plainify | htmlUnescape }}
## Experience
{{ range .Params.experience }}
### {{ .role }}, {{ .org }}

{{ .dates }}

{{ range .paras }}{{ . }}

{{ end }}{{ end }}
{{- with .Params.community }}
## Communities

{{ with $.Params.community_intro }}{{ . }} {{ end }}{{ range $i, $c := . }}{{ if $i }}{{ if eq (add $i 1) (len $.Params.community) }}, and {{ else }}, {{ end }}{{ end }}{{ $c.name }} ({{ $c.dates }}){{ end }}.
{{ end }}
{{- with .Params.tags }}
## Areas of focus

{{ delimit . ", " }}.
{{ end }}
