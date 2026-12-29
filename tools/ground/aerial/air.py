import subprocess,sys,math,os,json
G=json.load(open('geo.json'))
def get(x0,y0,s,px=1500):
    f=f'air/{x0}_{y0}_{s}.jpg'
    if os.path.exists(f) and os.path.getsize(f)>9000: return f
    lon=lambda x:G['LON0']+x/G['KX']; lat=lambda y:G['LAT0']+y/G['KY']; R=6378137; mx=lambda l:R*math.radians(l); my=lambda l:R*math.log(math.tan(math.pi/4+math.radians(l)/2))
    b=f"{mx(lon(x0))},{my(lat(y0))},{mx(lon(x0+s))},{my(lat(y0+s))}"
    c=subprocess.run(['curl','-s','-m','60','-A','asset-check/1.0','-o',f,'-w','%{http_code} %{size_download}',f'https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer/exportImage?bbox={b}&bboxSR=3857&imageSR=3857&size={px},{px}&format=jpg&f=image'],capture_output=True,text=True).stdout; print(f,c); return f
if __name__=='__main__': get(*map(int,sys.argv[1:4]))
